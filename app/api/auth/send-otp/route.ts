import { NextResponse } from "next/server";
import { extractRequestContext, maskEmail } from "@/lib/deviceParser";
import {
  getEmailConfigDiagnostics,
  sendOtpVerificationEmail,
} from "@/lib/emailService";
import { logError } from "@/lib/logError";
import {
  OTP_EXPIRY_MS,
  RESEND_COOLDOWN_MS,
  deleteOtpChallenge,
  isValidEmail,
  issueOtpChallenge,
  normalizeEmail,
} from "@/lib/otpService";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const rawEmail = typeof body.email === "string" ? body.email : "";
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const emailDiag = getEmailConfigDiagnostics();
  if (!emailDiag.configured) {
    return NextResponse.json(
      {
        error: `Email OTP delivery is not configured yet (${emailDiag.missingVars.join(", ")} missing). Configure SMTP or Resend credentials on the server to send verification codes.`,
        emailConfigured: false,
        missingVars: emailDiag.missingVars,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const context = extractRequestContext(req);

  try {
    const challenge = await issueOtpChallenge({
      email,
      ipAddress: context.ipAddress,
    });

    if (!challenge.ok) {
      return NextResponse.json(
        {
          error: challenge.error,
          retryAfterSeconds: challenge.retryAfterSeconds,
        },
        { status: challenge.status, headers: { "Cache-Control": "no-store" } },
      );
    }

    try {
      await sendOtpVerificationEmail(email, challenge.otp);
    } catch (deliveryErr) {
      await deleteOtpChallenge(challenge.challengeId);
      logError("OTP verification email failed", deliveryErr);
      const detail =
        deliveryErr instanceof Error ? deliveryErr.message : "Email delivery error.";
      return NextResponse.json(
        { error: `Could not send verification email: ${detail}` },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        email,
        maskedEmail: maskEmail(email),
        expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
        resendCooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logError("Issue OTP challenge failed", err);
    const detail = err instanceof Error ? err.message : "Could not generate OTP.";
    return NextResponse.json(
      { error: detail },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
