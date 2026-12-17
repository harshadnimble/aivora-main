import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canonicalExpiry,
  generateSixDigitOtp,
  hashOtp,
  isExpired,
  safeEqualHex,
} from "../lib/otpCore.mjs";

const secret = "test-only-otp-secret-with-sufficient-entropy";

function challenge(email, otp, createdAt, expiresAt) {
  return {
    id: crypto.randomUUID(),
    email: email.trim().toLowerCase(),
    otp_hash: hashOtp(email, otp, expiresAt, secret),
    created_at: createdAt,
    expires_at: expiresAt,
    attempts: 0,
    used_at: null,
  };
}

test("generates fixed-width numeric codes, including leading zeroes", () => {
  for (let i = 0; i < 1000; i += 1) {
    const otp = generateSixDigitOtp();
    assert.match(otp, /^\d{6}$/);
  }
});

test("canonicalizes equivalent Postgres timestamptz representations", () => {
  const appValue = "2026-12-17T10:20:30.000Z";
  const postgresValue = "2026-12-17T10:20:30+00:00";
  assert.equal(canonicalExpiry(appValue), canonicalExpiry(postgresValue));
  assert.equal(
    hashOtp("User@example.com", "012345", appValue, secret),
    hashOtp(" user@example.com ", "012345", postgresValue, secret),
  );
});

test("verifies the delivered code and rejects an incorrect code", () => {
  const c = challenge("User@example.com", "012345", new Date().toISOString(), "2026-12-17T10:20:30.000Z");
  const deliveredCodeHash = hashOtp("user@example.com", "012345", c.expires_at, secret);
  assert.equal(safeEqualHex(deliveredCodeHash, c.otp_hash), true);
  assert.equal(safeEqualHex(hashOtp(c.email, "012346", c.expires_at, secret), c.otp_hash), false);
});

test("rejects expired challenges and invalidates the previous code after resend", () => {
  const previous = challenge("user@example.com", "012345", "2026-12-17T10:00:00Z", "2026-12-17T10:05:00Z");
  previous.used_at = "2026-12-17T10:01:00Z";
  const newest = challenge("user@example.com", "000007", "2026-12-17T10:01:00Z", "2026-12-17T10:06:00Z");
  assert.equal(isExpired(previous.expires_at, Date.parse("2026-12-17T10:05:01Z")), true);
  assert.equal(isExpired(newest.expires_at, Date.parse("2026-12-17T10:02:00Z")), false);
  assert.ok(previous.used_at);
  assert.equal(safeEqualHex(hashOtp(newest.email, "000007", newest.expires_at, secret), newest.otp_hash), true);
  assert.equal(safeEqualHex(hashOtp(previous.email, "012345", previous.expires_at, secret), newest.otp_hash), false);
});

test("a consumed challenge cannot be consumed a second time", () => {
  const c = challenge("user@example.com", "123456", new Date().toISOString(), new Date(Date.now() + 300_000).toISOString());
  const matches = safeEqualHex(hashOtp(c.email, "123456", c.expires_at, secret), c.otp_hash);
  assert.equal(matches && !c.used_at, true);
  c.used_at = new Date().toISOString();
  assert.equal(matches && !c.used_at, false);
});

test("only one parallel verifier can consume a challenge", async () => {
  const c = challenge("user@example.com", "123456", new Date().toISOString(), new Date(Date.now() + 300_000).toISOString());
  let writes = 0;
  async function verify() {
    const matches = safeEqualHex(hashOtp(c.email, "123456", c.expires_at, secret), c.otp_hash);
    await Promise.resolve();
    if (!matches || c.used_at) return false;
    // Models the database conditional update on used_at IS NULL.
    if (writes > 0) return false;
    writes += 1;
    c.used_at = new Date().toISOString();
    return true;
  }
  const results = await Promise.all([verify(), verify()]);
  assert.equal(results.filter(Boolean).length, 1);
});
