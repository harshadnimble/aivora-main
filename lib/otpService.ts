import { localWithOtpStore } from "@/lib/localAuthDb";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabaseServer";
import {
  canonicalExpiry,
  generateSixDigitOtp as generateSixDigitOtpCore,
  hashOtp as hashOtpCore,
  isExpired,
  safeEqualHex,
} from "@/lib/otpCore.mjs";

export const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const MAX_OTP_ATTEMPTS = 5;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const MAX_REQUESTS_PER_EMAIL = 5;
export const MAX_REQUESTS_PER_IP = 12;

function logOtpDiagnostic(
  event: string,
  details: {
    challengeId?: string;
    createdAt?: string;
    expiresAt?: string;
    expired?: boolean;
    associationMatch?: boolean;
    hashMatch?: boolean;
    reason?: string;
  } = {},
) {
  console.info("[OTP diagnostic]", { event, ...details });
}

interface OtpChallengeRow {
  id: string;
  email: string;
  otp_hash: string;
  expires_at: string;
  attempts: number;
  used_at: string | null;
  created_at: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function generateSixDigitOtp(): string {
  return generateSixDigitOtpCore();
}

function getOtpSecret(): string {
  const secret =
    process.env.OTP_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secret) {
    throw new Error(
      "OTP_SECRET is not configured. Set OTP_SECRET in your environment variables.",
    );
  }
  return secret;
}

function hashOtp(email: string, otp: string, expiresAtIso: string): string {
  return hashOtpCore(normalizeEmail(email), otp, canonicalExpiry(expiresAtIso), getOtpSecret());
}

export type IssueOtpResult =
  | { ok: true; challengeId: string; otp: string; expiresAtIso: string }
  | { ok: false; status: number; error: string; retryAfterSeconds?: number };

export type VerifyOtpResult =
  | { ok: true; email: string }
  | { ok: false; error: string };

export async function issueOtpChallenge(params: {
  email: string;
  ipAddress: string;
}): Promise<IssueOtpResult> {
  const normalized = normalizeEmail(params.email);
  const now = Date.now();
  const windowStartMs = now - RATE_LIMIT_WINDOW_MS;
  const windowStartIso = new Date(windowStartMs).toISOString();

  if (!isSupabaseConfigured()) {
    return localWithOtpStore<IssueOtpResult>(async (challenges, setChallenges) => {
      const active = challenges.filter(
        (c) => new Date(c.created_at).getTime() >= windowStartMs,
      );
      const recentByEmail = active
        .filter((c) => c.email === normalized)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );

      if (recentByEmail.length > 0) {
        const elapsed = now - new Date(recentByEmail[0].created_at).getTime();
        if (elapsed < RESEND_COOLDOWN_MS) {
          const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
          return {
            result: {
              ok: false as const,
              status: 429,
              retryAfterSeconds: waitSec,
              error: `Please wait ${waitSec} seconds before requesting another OTP.`,
            },
          };
        }
        if (recentByEmail.length >= MAX_REQUESTS_PER_EMAIL) {
          return {
            result: {
              ok: false as const,
              status: 429,
              error:
                "Too many OTP requests for this email. Please wait 15 minutes and try again.",
            },
          };
        }
      }

      if (params.ipAddress && params.ipAddress !== "Unavailable") {
        const ipCount = active.filter(
          (c) => c.ip_address === params.ipAddress,
        ).length;
        if (ipCount >= MAX_REQUESTS_PER_IP) {
          return {
            result: {
              ok: false as const,
              status: 429,
              error:
                "Too many OTP requests from this network. Please try again later.",
            },
          };
        }
      }

      const nowIso = new Date(now).toISOString();
      const updated = active.map((c) =>
        c.email === normalized && !c.used_at ? { ...c, used_at: nowIso } : c,
      );

      const otp = generateSixDigitOtp();
      const expiresAtIso = new Date(now + OTP_EXPIRY_MS).toISOString();
      const challengeId = crypto.randomUUID();
      updated.push({
        id: challengeId,
        email: normalized,
        otp_hash: hashOtp(normalized, otp, expiresAtIso),
        expires_at: expiresAtIso,
        attempts: 0,
        used_at: null,
        ip_address: params.ipAddress,
        created_at: nowIso,
      });
      setChallenges(updated);

      return {
        result: { ok: true as const, challengeId, otp, expiresAtIso },
        save: true,
      };
    });
  }

  const supabase = getSupabaseAdmin();

  const { data: recentByEmail, error: emailErr } = await supabase
    .from("otp_challenges")
    .select("id, created_at")
    .eq("email", normalized)
    .gte("created_at", windowStartIso)
    .order("created_at", { ascending: false });

  if (emailErr) {
    throw new Error(`Database error checking OTP rate limit: ${emailErr.message}`);
  }

  if (recentByEmail && recentByEmail.length > 0) {
    const latestMs = new Date(recentByEmail[0].created_at).getTime();
    const elapsed = now - latestMs;
    if (elapsed < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
      return {
        ok: false,
        status: 429,
        retryAfterSeconds: waitSec,
        error: `Please wait ${waitSec} seconds before requesting another OTP.`,
      };
    }
    if (recentByEmail.length >= MAX_REQUESTS_PER_EMAIL) {
      return {
        ok: false,
        status: 429,
        error:
          "Too many OTP requests for this email. Please wait 15 minutes and try again.",
      };
    }
  }

  if (params.ipAddress && params.ipAddress !== "Unavailable") {
    const { count: ipCount, error: ipErr } = await supabase
      .from("otp_challenges")
      .select("id", { count: "exact", head: true })
      .eq("ip_address", params.ipAddress)
      .gte("created_at", windowStartIso);

    if (!ipErr && (ipCount ?? 0) >= MAX_REQUESTS_PER_IP) {
      return {
        ok: false,
        status: 429,
        error:
          "Too many OTP requests from this network. Please try again later.",
      };
    }
  }

  const { error: supersedeErr } = await supabase
    .from("otp_challenges")
    .update({ used_at: new Date(now).toISOString() })
    .eq("email", normalized)
    .is("used_at", null);

  if (supersedeErr) {
    throw new Error(`Database error replacing OTP challenge: ${supersedeErr.message}`);
  }

  const otp = generateSixDigitOtp();
  const expiresAtIso = new Date(now + OTP_EXPIRY_MS).toISOString();
  const otpHash = hashOtp(normalized, otp, expiresAtIso);

  const { data: inserted, error: insertErr } = await supabase
    .from("otp_challenges")
    .insert({
      email: normalized,
      otp_hash: otpHash,
      expires_at: expiresAtIso,
      attempts: 0,
      ip_address: params.ipAddress,
    })
    .select("id, email, created_at, expires_at")
    .single<{ id: string; email: string; created_at: string; expires_at: string }>();

  if (insertErr || !inserted) {
    throw new Error(
      `Database error saving OTP challenge: ${insertErr?.message || "unknown error"}`,
    );
  }

  logOtpDiagnostic("challenge_stored", {
    challengeId: inserted.id,
    createdAt: inserted.created_at,
    expiresAt: inserted.expires_at,
    associationMatch: normalizeEmail(inserted.email) === normalized,
  });

  return { ok: true, challengeId: inserted.id, otp, expiresAtIso };
}

export async function deleteOtpChallenge(challengeId: string): Promise<void> {
  try {
    if (!isSupabaseConfigured()) {
      await localWithOtpStore(async (challenges, setChallenges) => {
        setChallenges(challenges.filter((c) => c.id !== challengeId));
        return { result: undefined, save: true };
      });
      return;
    }
    const supabase = getSupabaseAdmin();
    await supabase.from("otp_challenges").delete().eq("id", challengeId);
  } catch {
    // Best-effort cleanup if email delivery fails
  }
}

export async function verifyAndConsumeOtp(params: {
  email: string;
  otp: string;
}): Promise<VerifyOtpResult> {
  const normalized = normalizeEmail(params.email);
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return localWithOtpStore<VerifyOtpResult>(async (challenges) => {
      const challenge = [...challenges]
        .filter((c) => c.email === normalized)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )[0];

      if (!challenge || challenge.used_at) {
        logOtpDiagnostic(challenge ? "challenge_inactive" : "challenge_missing", {
          ...(challenge ? { challengeId: challenge.id, createdAt: challenge.created_at } : {}),
          reason: challenge?.used_at ? "already_used_or_superseded" : "not_found",
        });
        return {
          result: {
            ok: false as const,
            error:
              "No active verification code found. Please request a new OTP.",
          },
        };
      }

      const associationMatch = normalizeEmail(challenge.email) === normalized;
      const expired = isExpired(challenge.expires_at);
      logOtpDiagnostic("challenge_found", {
        challengeId: challenge.id,
        createdAt: challenge.created_at,
        expiresAt: challenge.expires_at,
        expired,
        associationMatch,
      });
      if (!associationMatch) {
        return { result: { ok: false as const, error: "No active verification code found. Please request a new OTP." } };
      }

      if (expired) {
        challenge.used_at = nowIso;
        logOtpDiagnostic("verification_rejected", { challengeId: challenge.id, reason: "expired" });
        return {
          result: {
            ok: false as const,
            error:
              "This verification code has expired. Please request a new OTP.",
          },
          save: true,
        };
      }

      if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
        challenge.used_at = nowIso;
        logOtpDiagnostic("verification_rejected", { challengeId: challenge.id, reason: "attempt_limit" });
        return {
          result: {
            ok: false as const,
            error: "Maximum attempts reached. Please request a new OTP.",
          },
          save: true,
        };
      }

      const candidateHash = hashOtp(
        normalized,
        params.otp.trim(),
        challenge.expires_at,
      );
      if (!safeEqualHex(candidateHash, challenge.otp_hash)) {
        challenge.attempts += 1;
        logOtpDiagnostic("hash_compared", {
          challengeId: challenge.id,
          hashMatch: false,
          reason: "mismatch",
        });
        logOtpDiagnostic("verification_rejected", {
          challengeId: challenge.id,
          reason: "hash_mismatch",
        });
        if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
          challenge.used_at = nowIso;
          return {
            result: {
              ok: false as const,
              error: "Too many incorrect attempts. Please request a new OTP.",
            },
            save: true,
          };
        }
        return {
          result: {
            ok: false as const,
            error: `Incorrect OTP code (${MAX_OTP_ATTEMPTS - challenge.attempts} attempts remaining).`,
          },
          save: true,
        };
      }

      challenge.used_at = nowIso;
      logOtpDiagnostic("hash_compared", {
        challengeId: challenge.id,
        hashMatch: true,
        reason: "match",
      });
      return {
        result: { ok: true as const, email: normalized },
        save: true,
      };
    });
  }

  const supabase = getSupabaseAdmin();

  // Compare first, then atomically update the attempt count and used state.
  for (let round = 0; round <= MAX_OTP_ATTEMPTS; round += 1) {
    // Only the newest code counts. Falling back to an older unused one would
    // hand out extra attempts when several codes were requested at once.
    const { data: challenge, error: fetchErr } = await supabase
      .from("otp_challenges")
      .select("*")
      .eq("email", normalized)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<OtpChallengeRow>();

    if (fetchErr) {
      throw new Error(`Database error reading OTP challenge: ${fetchErr.message}`);
    }

    if (!challenge || challenge.used_at) {
      logOtpDiagnostic(challenge ? "challenge_inactive" : "challenge_missing", {
        ...(challenge ? { challengeId: challenge.id, createdAt: challenge.created_at } : {}),
        reason: challenge?.used_at ? "already_used_or_superseded" : "not_found",
      });
      return {
        ok: false,
        error: "No active verification code found. Please request a new OTP.",
      };
    }

    const associationMatch = normalizeEmail(challenge.email) === normalized;
    const expired = isExpired(challenge.expires_at);
    logOtpDiagnostic("challenge_found", {
      challengeId: challenge.id,
      createdAt: challenge.created_at,
      expiresAt: challenge.expires_at,
      expired,
      associationMatch,
    });
    if (!associationMatch) {
      logOtpDiagnostic("verification_rejected", {
        challengeId: challenge.id,
        reason: "email_association_mismatch",
      });
      return { ok: false, error: "No active verification code found. Please request a new OTP." };
    }
    if (expired || challenge.attempts >= MAX_OTP_ATTEMPTS) {
      const { error: closeErr } = await supabase
        .from("otp_challenges")
        .update({ used_at: nowIso })
        .eq("id", challenge.id);
      if (closeErr) {
        throw new Error(`Database error closing OTP challenge: ${closeErr.message}`);
      }
      logOtpDiagnostic("verification_rejected", {
        challengeId: challenge.id,
        reason: expired ? "expired" : "attempt_limit",
      });
      return {
        ok: false,
        error: expired
          ? "This verification code has expired. Please request a new OTP."
          : "Maximum attempts reached. Please request a new OTP.",
      };
    }

    const candidateHash = hashOtp(
      normalized,
      params.otp.trim(),
      canonicalExpiry(challenge.expires_at),
    );
    const matches = safeEqualHex(candidateHash, challenge.otp_hash);
    logOtpDiagnostic("hash_compared", {
      challengeId: challenge.id,
      hashMatch: matches,
      reason: matches ? "match" : "mismatch",
    });
    const nextAttempts = challenge.attempts + 1;
    const exhausted = nextAttempts >= MAX_OTP_ATTEMPTS;

    const updates: { attempts: number; used_at?: string } = { attempts: nextAttempts };
    if (matches || exhausted) updates.used_at = nowIso;

    const { data: updated, error: updateErr } = await supabase
      .from("otp_challenges")
      .update(updates)
      .eq("id", challenge.id)
      .eq("attempts", challenge.attempts)
      .is("used_at", null)
      .select("id")
      .maybeSingle<{ id: string }>();
    if (updateErr) {
      throw new Error(`Database error updating OTP challenge: ${updateErr.message}`);
    }
    if (!updated) continue;

    if (!matches) {
      logOtpDiagnostic("verification_rejected", {
        challengeId: challenge.id,
        reason: exhausted ? "attempt_limit_after_mismatch" : "hash_mismatch",
      });
      return exhausted
        ? { ok: false, error: "Too many incorrect OTP attempts. Please request a new OTP." }
        : {
            ok: false,
            error: `Incorrect OTP code (${MAX_OTP_ATTEMPTS - nextAttempts} attempts remaining).`,
          };
    }
    return { ok: true, email: normalized };
  }

  return {
    ok: false,
    error: "Too many simultaneous attempts. Please try again.",
  };
}
