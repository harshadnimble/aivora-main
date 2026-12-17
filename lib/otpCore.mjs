import crypto from "node:crypto";

export function generateSixDigitOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export function canonicalExpiry(value) {
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) throw new Error("Invalid OTP expiry timestamp.");
  return timestamp.toISOString();
}

export function isExpired(expiresAt, nowMs = Date.now()) {
  return nowMs > new Date(expiresAt).getTime();
}

export function hashOtp(email, otp, expiresAt, secret) {
  return crypto
    .createHmac("sha256", secret)
    .update(`${email.trim().toLowerCase()}:${otp}:${canonicalExpiry(expiresAt)}`)
    .digest("hex");
}

export function safeEqualHex(a, b) {
  if (!/^[\da-f]{64}$/i.test(a) || !/^[\da-f]{64}$/i.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
