import crypto from "node:crypto";
import { cookies } from "next/headers";
import { after, NextResponse } from "next/server";
import { extractRequestContext, getAppOrigin } from "@/lib/deviceParser";
import { isEmailDeliveryConfigured, sendAdminLoginNotification } from "@/lib/emailService";
import { logError } from "@/lib/logError";
import { normalizeEmail } from "@/lib/otpService";
import { recordSuccessfulLogin } from "@/lib/supabaseServer";
import {
  GOOGLE_NONCE_COOKIE,
  GOOGLE_REDIRECT_COOKIE,
  GOOGLE_STATE_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  signSessionToken,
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

    const email = normalizeEmail(googleUser.email);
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
    const context = extractRequestContext(req);
    const { user, event, loginType } = await recordSuccessfulLogin(email, context, true, {
      fullName: googleUser.name ?? null,
      avatarUrl: googleUser.picture ?? null,
      googleId: googleUser.sub,
      authProvider: "google",
    });
    if (isEmailDeliveryConfigured()) {
      after(async () => {
        try {
          await sendAdminLoginNotification({
            userEmail: user.email,
            userName: user.full_name ?? "Not provided",
            userId: user.id,
            loginAtIso: event.login_at,
            accountCreatedAtIso: user.created_at,
            loginType,
            loginMethod: "Google",
            deviceType: context.deviceType,
            browser: context.browser,
            os: context.os,
            location: context.location,
            eventId: event.id,
          });
        } catch (err) {
          logError("Login record email failed", err);
        }
      });
    } else {
      logError(
        "Admin login notification skipped (email delivery not configured)",
        new Error("Missing SMTP_PASS or RESEND_API_KEY"),
      );
    }
    const { token } = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      signedInAt: event.login_at,
    });

    const res = NextResponse.redirect(new URL(redirectPath, origin));
    clearOauthCookies(res);
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
    return res;
  } catch (err) {
    logError("Google sign-in failed", err);
    return redirectError("google_failed");
  }
}
