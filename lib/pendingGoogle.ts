import crypto from "node:crypto";

// Holds a verified Google profile between the Google redirect and OTP entry.
export const GOOGLE_PENDING_COOKIE = "aivora_google_pending";
export const GOOGLE_PENDING_TTL_SECONDS = 15 * 60;

export interface PendingGoogleProfile {
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  googleId: string;
}

// The "google-pending:" prefix keeps this signature from ever passing as a session token.
function sign(payload: string): string {
  const secret =
    process.env.OTP_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secret) throw new Error("OTP_SECRET is not configured.");
  return crypto
    .createHmac("sha256", secret)
    .update(`google-pending:${payload}`)
    .digest("base64url");
}

export function sealPendingGoogle(profile: PendingGoogleProfile): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...profile,
      expiresAt: Date.now() + GOOGLE_PENDING_TTL_SECONDS * 1000,
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function openPendingGoogle(token: string | undefined): PendingGoogleProfile | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return null;
  }
  const { expiresAt, ...profile } = JSON.parse(
    Buffer.from(payload, "base64url").toString("utf8"),
  ) as PendingGoogleProfile & { expiresAt: number };
  return Date.now() < expiresAt ? profile : null;
}
