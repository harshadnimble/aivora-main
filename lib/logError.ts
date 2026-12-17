// Server-side error logging with secret values and one-time codes stripped out.
const SECRET_ENV_VARS = [
  "SMTP_PASS",
  "RESEND_API_KEY",
  "OTP_SECRET",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GOOGLE_CLIENT_SECRET",
];

export function logError(context: string, error: unknown): void {
  let detail =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  // Mail errors carry these; they tell DNS, connection and login failures apart.
  const { code, command, responseCode, provider, providerName, statusCode } =
    (error ?? {}) as Record<string, unknown>;
  const facts = Object.entries({ code, command, responseCode, provider, providerName, statusCode })
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${value}`);
  if (facts.length) detail += ` (${facts.join(" ")})`;
  for (const name of SECRET_ENV_VARS) {
    const value = process.env[name]?.trim();
    if (value) detail = detail.replaceAll(value, "[redacted]");
  }
  detail = detail.replace(/\b\d{6}\b/g, "[redacted]");
  console.error(`[CodePalette] ${context}: ${detail}`);
}
