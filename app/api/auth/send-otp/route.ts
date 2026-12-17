import { NextResponse } from "next/server";
import { extractRequestContext, maskEmail } from "@/lib/deviceParser";
import {
  isEmailDeliveryConfigured,
  sendOtpVerificationEmail,
} from "@/lib/emailService";
import { logError } from "@/lib/logError";
import {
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
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const email = normalizeEmail(body.email ?? "");
  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  // Free email sign-in is a development-only fallback; never use it to authenticate production identities.
  if (!isEmailDeliveryConfigured()) {
    if (process.env.NODE_ENV !== "development") {
      return NextResponse.json(
        { error: "Email verification is not configured. Please use Google sign-in or contact the site administrator." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      {
        ok: false,
        emailConfigured: false,
        email,
        maskedEmail: maskEmail(email),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const context = extractRequestContext(req);

  try {
    const issued = await issueOtpChallenge({
      email,
      ipAddress: context.ipAddress,
    });

    if (!issued.ok) {
      return NextResponse.json(
        {
          error: issued.error,
          ...(issued.retryAfterSeconds
            ? { retryAfterSeconds: issued.retryAfterSeconds }
            : {}),
        },
        {
          status: issued.status,
          headers: {
            "Cache-Control": "no-store",
            ...(issued.retryAfterSeconds
              ? { "Retry-After": String(issued.retryAfterSeconds) }
              : {}),
          },
        },
      );
    }

    try {
      await sendOtpVerificationEmail(email, issued.otp);
    } catch (mailErr) {
      await deleteOtpChallenge(issued.challengeId);
      logError("OTP delivery failed", mailErr);
      return NextResponse.json(
        { error: "Could not send your verification code. Please try again." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        emailConfigured: true,
        email,
        maskedEmail: maskEmail(email),
        expiresInSeconds: 300,
        cooldownSeconds: 60,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logError("OTP request failed", err);
    return NextResponse.json(
      { error: "Could not start verification. Please try again later." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
