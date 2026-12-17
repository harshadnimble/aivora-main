import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { extractRequestContext, getAppOrigin } from "@/lib/deviceParser";
import {
  isEmailDeliveryConfigured,
  sendOtpVerificationEmail,
} from "@/lib/emailService";
import { logError } from "@/lib/logError";
import {
  deleteOtpChallenge,
  issueOtpChallenge,
  normalizeEmail,
} from "@/lib/otpService";
import {
  GOOGLE_PENDING_COOKIE,
  GOOGLE_PENDING_TTL_SECONDS,
  sealPendingGoogle,
} from "@/lib/pendingGoogle";
import {
  GOOGLE_NONCE_COOKIE,
  GOOGLE_REDIRECT_COOKIE,
  GOOGLE_STATE_COOKIE,
} from "@/lib/sessionToken";

export const runtime = "nodejs";

interface GoogleIdClaims {
  iss?: string;
  aud?: string | string[];
  exp?: number;
  nonce?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

interface GoogleJwk extends crypto.JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

let cachedGoogleKeys: GoogleJwk[] = [];
let googleKeysExpireAt = 0;

async function getGoogleSigningKeys(): Promise<GoogleJwk[]> {
  if (cachedGoogleKeys.length && Date.now() < googleKeysExpireAt) {
    return cachedGoogleKeys;
  }
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not retrieve Google signing keys.");
  const body = (await response.json()) as { keys?: GoogleJwk[] };
  if (!Array.isArray(body.keys)) throw new Error("Google signing keys were invalid.");
  const cacheControl = response.headers.get("cache-control") ?? "";
  const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1] ?? 300);
  cachedGoogleKeys = body.keys;
  googleKeysExpireAt = Date.now() + Math.max(60, maxAge) * 1000;
  return cachedGoogleKeys;
}

async function verifyGoogleIdToken(idToken: string, clientId: string): Promise<GoogleIdClaims> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Google ID token format was invalid.");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Google ID token signing algorithm was invalid.");
  }
  const signingKey = (await getGoogleSigningKeys()).find((key) => key.kid === header.kid);
  if (!signingKey) throw new Error("Google ID token signing key was not found.");
  const publicKey = crypto.createPublicKey({ key: signingKey, format: "jwk" });
  const signature = Buffer.from(parts[2], "base64url");
  const validSignature = crypto.verify(
    "RSA-SHA256",
    Buffer.from(`${parts[0]}.${parts[1]}`),
    publicKey,
    signature,
  );
  if (!validSignature) throw new Error("Google ID token signature was invalid.");

  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as GoogleIdClaims;
  const validIssuer = claims.iss === "accounts.google.com" || claims.iss === "https://accounts.google.com";
  const validAudience = Array.isArray(claims.aud)
    ? claims.aud.includes(clientId)
    : claims.aud === clientId;
  if (!validIssuer || !validAudience || !claims.exp || claims.exp * 1000 <= Date.now()) {
    throw new Error("Google ID token claims were invalid or expired.");
  }
  return claims;
}

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function clearOauthCookies(res: NextResponse) {
  res.cookies.delete(GOOGLE_STATE_COOKIE);
  res.cookies.delete(GOOGLE_NONCE_COOKIE);
  res.cookies.delete(GOOGLE_REDIRECT_COOKIE);
}

export async function GET(req: Request) {
  const origin = getAppOrigin(req);
  const url = new URL(req.url);
  const oauthError = url.searchParams.get("error");
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const cookieStore = await cookies();

  const redirectError = (codeName: string) => {
    const res = NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(codeName)}`, origin),
    );
    clearOauthCookies(res);
    return res;
  };

  if (oauthError) {
    return redirectError(
      oauthError === "access_denied" ? "google_cancelled" : "google_failed",
    );
  }

  const storedState = cookieStore.get(GOOGLE_STATE_COOKIE)?.value ?? "";
  const storedNonce = cookieStore.get(GOOGLE_NONCE_COOKIE)?.value ?? "";
  if (!code || !storedNonce || !safeEqual(state, storedState)) {
    return redirectError("google_invalid_state");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectError("google_not_configured");
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    if (!tokenRes.ok) return redirectError("google_failed");

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      id_token?: string;
    };
    if (!tokenData.access_token || !tokenData.id_token) {
      return redirectError("google_failed");
    }

    const profile = await verifyGoogleIdToken(tokenData.id_token, clientId);
    if (
      !profile.nonce ||
      !safeEqual(profile.nonce, storedNonce) ||
      !profile.sub ||
      !profile.email ||
      profile.email_verified !== true
    ) {
      return redirectError("google_unverified_email");
    }

    const userInfoRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        cache: "no-store",
      },
    );
    if (!userInfoRes.ok) return redirectError("google_failed");
    const googleUser = (await userInfoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    if (
      !googleUser.sub ||
      googleUser.sub !== profile.sub ||
      !googleUser.email ||
      googleUser.email.toLowerCase() !== profile.email.toLowerCase() ||
      googleUser.email_verified !== true
    ) {
      return redirectError("google_unverified_email");
    }

    if (!isEmailDeliveryConfigured()) {
      return redirectError("otp_not_configured");
    }

    const email = normalizeEmail(googleUser.email);
    const issued = await issueOtpChallenge({
      email,
      ipAddress: extractRequestContext(req).ipAddress,
    });
    // A cooldown means a code was just sent and is still valid.
    if (!issued.ok && !issued.retryAfterSeconds) {
      return redirectError("otp_rate_limited");
    }
    if (issued.ok) {
      try {
        await sendOtpVerificationEmail(email, issued.otp);
      } catch (err) {
        await deleteOtpChallenge(issued.challengeId);
        logError("OTP delivery failed", err);
        return redirectError("otp_send_failed");
      }
    }

    let redirectPath = "/";
    try {
      const storedRedirect = cookieStore.get(GOOGLE_REDIRECT_COOKIE)?.value;
      const decoded = storedRedirect ? decodeURIComponent(storedRedirect) : "/";
      if (decoded.startsWith("/") && !decoded.startsWith("//")) {
        redirectPath = decoded;
      }
    } catch {
      redirectPath = "/";
    }
    const otpUrl = new URL("/login", origin);
    otpUrl.searchParams.set("step", "otp");
    otpUrl.searchParams.set("redirect", redirectPath);
    if (!issued.ok) {
      otpUrl.searchParams.set("cooldown", String(issued.retryAfterSeconds));
    }
    // Fragment, so the address stays out of server logs.
    otpUrl.hash = new URLSearchParams({ email }).toString();

    const res = NextResponse.redirect(otpUrl);
    clearOauthCookies(res);
    res.cookies.set(
      GOOGLE_PENDING_COOKIE,
      sealPendingGoogle({
        email,
        fullName: googleUser.name ?? null,
        avatarUrl: googleUser.picture ?? null,
        googleId: googleUser.sub,
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: GOOGLE_PENDING_TTL_SECONDS,
      },
    );
    return res;
  } catch (err) {
    logError("Google sign-in failed", err);
    return redirectError("google_failed");
  }
}
