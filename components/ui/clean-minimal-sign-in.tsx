"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  LogOut,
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
  const [loading, setLoading] = useState(false);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [error, setError] = useState("");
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
          "Google sign-in is not configured yet. Please contact the site administrator.",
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

  async function handleSwitchAccount() {
    setLoading(true);
    await signOutSession();
    setSession(null);
    setError("");
    setLoading(false);
  }

  function handleOpenWithGmail() {
    setError("");
    setGmailLoading(true);
    window.location.href = `/api/auth/google?redirect=${encodeURIComponent(redirectPath)}`;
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

          <h1 className="text-center text-[26px] font-bold tracking-tight text-[#F5F5F5]">
            Welcome back
          </h1>
          <p className="mt-1.5 text-center text-sm text-[#A1A1AA]">
            Sign in or create your account to continue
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
              Sign in securely with your Google account. For account security
              and audit protection, we record login timestamps and basic device
              metadata (device type, browser, OS, and approximate region) and
              notify the administrator upon successful sign-in.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export { SignIn2 };
export default SignIn2;
