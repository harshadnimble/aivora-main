"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RotateCcw,
  X,
} from "lucide-react";
import {
  AUTH_EVENT,
  getUserSession,
  signOutSession,
  syncServerSession,
  type UserSession,
} from "@/lib/auth";

function AivoraMark() {
  return (
    <Link
      href="/"
      className="mb-5 inline-flex w-full items-center justify-center gap-2 transition-opacity hover:opacity-80"
    >
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M14 4.5C15.8 4.5 17.2 6.2 18.8 9.2L22.5 16.2C23.8 18.7 22.8 21.8 20.1 22.5C17.8 23.1 15.8 21.5 14 20.4C12.2 21.5 10.2 23.1 7.9 22.5C5.2 21.8 4.2 18.7 5.5 16.2L9.2 9.2C10.8 6.2 12.2 4.5 14 4.5Z"
          stroke="#D9F238"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.6 15.6C11.4 14.3 16.6 14.3 18.4 15.6"
          stroke="#D9F238"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-xl font-bold tracking-[0.04em] text-[#F5F5F5]">
        AIVORA
      </span>
    </Link>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const SignIn2 = () => {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [showTerms, setShowTerms] = useState(false);
  const [session, setSession] = useState<UserSession | null>(null);
  const [redirectPath, setRedirectPath] = useState("/");

  useEffect(() => {
    const sync = () => setSession(getUserSession());
    sync();
    void syncServerSession();

    const params = new URLSearchParams(window.location.search);
    const redirectParam = params.get("redirect");
    if (
      redirectParam &&
      redirectParam.startsWith("/") &&
      !redirectParam.startsWith("//")
    ) {
      setRedirectPath(redirectParam);
    }

    const oauthErr = params.get("error");
    if (oauthErr) {
      const errorMessages: Record<string, string> = {
        google_not_configured:
          "Google sign-in is not configured yet. Please sign in with Email OTP or configure Google OAuth.",
        google_cancelled: "Google sign-in was cancelled.",
        google_invalid_state:
          "Google sign-in session expired. Please try again.",
        google_unverified_email:
          "Your Google account email must be verified to sign in.",
        google_failed: "Could not complete Google sign-in. Please try again.",
      };
      setError(errorMessages[oauthErr] ?? "Google sign-in failed.");
    }

    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleSwitchAccount() {
    setLoading(true);
    await signOutSession();
    setSession(null);
    setStep("email");
    setOtp("");
    setError("");
    setInfo("");
    setLoading(false);
  }

  function handleOpenWithGmail() {
    setError("");
    setGmailLoading(true);
    window.location.href = `/api/auth/google?redirect=${encodeURIComponent(redirectPath)}`;
  }

  async function requestOtp(e?: React.FormEvent) {
    e?.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleaned }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        maskedEmail?: string;
        resendCooldownSeconds?: number;
        retryAfterSeconds?: number;
      };
      if (!res.ok) {
        if (json.retryAfterSeconds) setCooldown(json.retryAfterSeconds);
        setError(json.error || "Could not send verification code.");
        return;
      }
      setMaskedEmail(json.maskedEmail || cleaned);
      setStep("otp");
      setOtp("");
      setCooldown(json.resendCooldownSeconds ?? 60);
      setInfo("A 6-digit verification code has been sent to your email.");
    } catch {
      setError("Network error requesting verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const code = otp.replace(/\s+/g, "").trim();
    if (!/^\d{6}$/.test(code)) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: code }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "Verification failed. Please try again.");
        return;
      }
      await syncServerSession();
      router.push(redirectPath);
      router.refresh();
    } catch {
      setError("Network error verifying code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (session) {
    return (
      <div className="aivora-signin">
        <section className="signin-art" aria-label="Aivora creative workspace">
          <Link href="/" className="signin-back">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <div className="signin-art-copy">
            <span className="signin-art-kicker">AIVORA WORKSPACE</span>
            <h2>
              Make room
              <br />
              for your next
              <br />
              <em>big idea.</em>
            </h2>
            <p>One focused workspace for the work ahead.</p>
          </div>
          <span className="signin-art-caption">
            Create with clarity. Move with purpose.
          </span>
        </section>
        <div className="signin-form-side">
          <div className="signin-panel signin-panel-success">
            <AivoraMark />
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#35C98A]/30 bg-[#35C98A]/10 text-[#35C98A]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="mb-1.5 text-2xl font-bold tracking-tight">
              Signed in
            </h2>
            <p className="mb-6 text-sm text-[#A1A1AA]">
              Verified account:{" "}
              <span className="font-medium text-[#F5F5F5]">{session.email}</span>
            </p>

            <div className="flex flex-col gap-2.5">
              <Link
                href={redirectPath}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#D9F238] text-sm font-semibold text-[#17191B] transition hover:bg-[#CBE52D]"
              >
                Go to workspace
              </Link>
              {session.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#303336] bg-[#141618] text-sm font-medium text-[#F5F5F5] transition hover:bg-[#282B2E]"
                >
                  Open Admin Dashboard
                </Link>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={handleSwitchAccount}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#303336] bg-[#202326] text-sm font-medium text-[#A1A1AA] transition hover:bg-[#282B2E] hover:text-[#F5F5F5] disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                Sign in as another user
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="aivora-signin">
      <section className="signin-art" aria-label="Aivora creative workspace">
        <Link href="/" className="signin-back">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>
        <div className="signin-art-copy">
          <span className="signin-art-kicker">AIVORA WORKSPACE</span>
          <h2>
            Make room
            <br />
            for your next
            <br />
            <em>big idea.</em>
          </h2>
          <p>One focused workspace for the work ahead.</p>
        </div>
        <span className="signin-art-caption">
          Create with clarity. Move with purpose.
        </span>
      </section>

      <div className="signin-form-side">
        <div className="signin-panel">
          <AivoraMark />

          {step === "email" ? (
            <>
              <h1 className="text-center text-[26px] font-bold tracking-tight text-[#F5F5F5]">
                Welcome back
              </h1>
              <p className="mt-1.5 text-center text-sm text-[#A1A1AA]">
                Sign in with your email OTP or Google account
              </p>

              <button
                type="button"
                disabled={loading || gmailLoading}
                onClick={handleOpenWithGmail}
                className="signin-google mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#303336] bg-[#141618] px-4 text-sm font-medium text-[#F5F5F5] transition hover:border-[#3E4246] hover:bg-[#282B2E] disabled:opacity-60"
              >
                {gmailLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <GoogleIcon />
                )}
                <span>
                  {gmailLoading
                    ? "Connecting to Google…"
                    : "Continue with Google"}
                </span>
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#303336]" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                  or email OTP
                </span>
                <div className="h-px flex-1 bg-[#303336]" />
              </div>

              <form onSubmit={requestOtp} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="signin-email"
                    className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                    <input
                      id="signin-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="h-11 w-full rounded-xl border border-[#303336] bg-[#141618] pl-9 pr-3 text-sm text-[#F5F5F5] placeholder:text-[#71717A] focus:border-[#D9F238] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || gmailLoading}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D9F238] text-sm font-semibold text-[#17191B] transition hover:bg-[#CBE52D] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending OTP…
                    </>
                  ) : (
                    <>
                      <span>Continue</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="text-center text-[24px] font-bold tracking-tight text-[#F5F5F5]">
                Enter verification code
              </h1>
              <p className="mt-1.5 text-center text-sm text-[#A1A1AA]">
                Code sent to{" "}
                <span className="font-medium text-[#F5F5F5]">
                  {maskedEmail}
                </span>
              </p>

              <form onSubmit={verifyOtp} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="signin-otp"
                    className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
                  >
                    6-digit code
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                    <input
                      id="signin-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      autoFocus
                      value={otp}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="000000"
                      className="h-12 w-full rounded-xl border border-[#303336] bg-[#141618] pl-9 pr-3 text-center font-mono text-lg tracking-[0.35em] text-[#F5F5F5] placeholder:tracking-normal placeholder:text-[#71717A] focus:border-[#D9F238] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D9F238] text-sm font-semibold text-[#17191B] transition hover:bg-[#CBE52D] disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying…
                    </>
                  ) : (
                    "Verify & sign in"
                  )}
                </button>
              </form>

              <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  disabled={loading || cooldown > 0}
                  onClick={() => void requestOtp()}
                  className="inline-flex items-center gap-1.5 font-medium text-[#D9F238] hover:underline disabled:text-[#71717A] disabled:no-underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setStep("email");
                    setOtp("");
                    setError("");
                    setInfo("");
                  }}
                  className="font-medium text-[#A1A1AA] hover:text-[#F5F5F5]"
                >
                  Change email
                </button>
              </div>
            </>
          )}

          {info && !error && (
            <p className="mt-4 rounded-xl border border-[#35C98A]/30 bg-[#35C98A]/10 px-3 py-2 text-xs text-[#35C98A]">
              {info}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-[#F16C6C]/30 bg-[#F16C6C]/10 px-3 py-2 text-xs text-[#F16C6C]"
            >
              {error}
            </p>
          )}

          <p className="mt-6 text-center text-xs text-[#71717A]">
            By continuing, you agree to our{" "}
            <button
              type="button"
              onClick={() => setShowTerms(true)}
              className="underline underline-offset-2 hover:text-[#F5F5F5]"
            >
              Terms of Service
            </button>
          </p>
        </div>
      </div>

      {showTerms && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowTerms(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Terms of Service & Privacy Notice"
            className="card max-h-[85vh] w-full max-w-md overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F5F5F5]">
                Terms &amp; Security Notice
              </h2>
              <button
                type="button"
                onClick={() => setShowTerms(false)}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-lg text-[#A1A1AA] hover:bg-[#282B2E] hover:text-[#F5F5F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[#A1A1AA]">
              Sign in securely with Email OTP or your Google account. For account
              security and audit protection, we record login timestamps and basic
              device metadata (device type, browser, OS, and approximate region)
              and notify the administrator upon successful sign-in.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export { SignIn2 };
export default SignIn2;
