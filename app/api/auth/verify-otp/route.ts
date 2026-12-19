import { after, NextResponse } from "next/server";
import { extractRequestContext } from "@/lib/deviceParser";
import {
  isEmailDeliveryConfigured,
  sendAdminLoginNotification,
} from "@/lib/emailService";
import { logError } from "@/lib/logError";
import {
  isValidEmail,
  normalizeEmail,
  verifyAndConsumeOtp,
} from "@/lib/otpService";
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  signSessionToken,
} from "@/lib/sessionToken";
import { recordSuccessfulLogin } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { email?: string; otp?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = normalizeEmail(typeof body.email === "string" ? body.email : "");
  const otp = typeof body.otp === "string" ? body.otp.trim() : "";

  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!/^\d{6}$/.test(otp)) {
    return NextResponse.json(
      { error: "Please enter the 6-digit verification code." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const verification = await verifyAndConsumeOtp({ email, otp });
    if (!verification.ok) {
      return NextResponse.json(
        { error: verification.error },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const context = extractRequestContext(req);
    const { user, event, loginType } = await recordSuccessfulLogin(
      verification.email,
      context,
      true,
      {
        authProvider: "email-otp",
        loginMethod: "Email OTP",
      },
    );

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
            loginMethod: "Email OTP",
            deviceType: context.deviceType,
            browser: context.browser,
            os: context.os,
            location: context.location,
            eventId: event.id,
          });
        } catch (err) {
          logError("Admin login notification failed", err);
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

    const res = NextResponse.json(
      {
        ok: true,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          signedInAt: event.login_at,
          name: user.full_name ?? null,
          avatarUrl: user.avatar_url ?? null,
          provider: "email-otp" as const,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );

    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });

    return res;
  } catch (err) {
    logError("Verify OTP failed", err);
    const detail = err instanceof Error ? err.message : "Authentication failed.";
    return NextResponse.json(
      { error: detail },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
