export const SESSION_COOKIE = "codepalette_session";
export const GOOGLE_STATE_COOKIE = "aivora_google_state";
export const GOOGLE_NONCE_COOKIE = "aivora_google_nonce";
export const GOOGLE_REDIRECT_COOKIE = "aivora_google_redirect";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const SESSION_REFRESH_AGE_MS = 24 * 60 * 60 * 1000; // refresh after 24h

export interface VerifiedSession {
  userId: string;
  email: string;
  role: "user" | "admin";
  signedInAt: string;
  issuedAt: number;
  expiresAt: number;
}

export function getAdminEmail(): string {
  return (
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim().toLowerCase() ||
    process.env.ADMIN_NOTIFY_EMAIL?.trim().toLowerCase() ||
    "contact.codepalette@gmail.com"
  );
}

export function isAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === getAdminEmail();
}

function getSecretString(): string {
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

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function importHmacKey(): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecretString()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signSessionToken(params: {
  userId: string;
  email: string;
  role: "user" | "admin";
  signedInAt?: string;
}): Promise<{ token: string; session: VerifiedSession }> {
  const now = Date.now();
  const session: VerifiedSession = {
    userId: params.userId,
    email: params.email.trim().toLowerCase(),
    role: params.role,
    signedInAt: params.signedInAt ?? new Date(now).toISOString(),
    issuedAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };

  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  const key = await importHmacKey();
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  const sigB64 = toBase64Url(new Uint8Array(signature));
  return { token: `${payload}.${sigB64}`, session };
}

export async function verifySessionToken(
  token: string | undefined,
): Promise<VerifiedSession | null> {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;

  const payload = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);

  try {
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as BufferSource,
      new TextEncoder().encode(payload),
    );
    if (!valid) return null;

    const json = new TextDecoder().decode(fromBase64Url(payload));
    const parsed = JSON.parse(json) as Partial<VerifiedSession>;
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.expiresAt !== "number" ||
      Date.now() > parsed.expiresAt
    ) {
      return null;
    }

    return {
      userId: parsed.userId,
      email: parsed.email.toLowerCase(),
      role: parsed.role === "admin" && isAdminEmail(parsed.email) ? "admin" : "user",
      signedInAt: parsed.signedInAt ?? new Date().toISOString(),
      issuedAt: parsed.issuedAt ?? Date.now(),
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}
