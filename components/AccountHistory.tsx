"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Monitor, ShieldCheck, Smartphone, Tablet } from "lucide-react";
import { signOutSession } from "@/lib/auth";

interface UserProfile {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  auth_provider?: string;
  created_at: string;
  last_login_at: string | null;
  login_count: number;
  role: string;
}

interface LoginEvent {
  id: string;
  login_at: string;
  login_type: string;
  login_method?: string;
  device_type: string;
  browser: string;
  os: string;
  location: string | null;
}

export default function AccountHistory() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activity, setActivity] = useState<LoginEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    fetch("/api/auth/history", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not load login history.");
        return data;
      })
      .then((data) => {
        setUser(data.user ?? null);
        setActivity(data.activity ?? []);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Could not load login history."))
      .finally(() => setLoading(false));
  }, []);

  async function handleLogout() {
    await signOutSession();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-6">
      <div className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow mb-1 inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
            Verified account
          </p>
          <div className="flex items-center gap-3">
            {user?.avatar_url && <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" className="h-11 w-11 rounded-full object-cover" />}
            <div>
              <h1 className="font-display text-2xl font-semibold">
                {user?.full_name || user?.email || (loading ? "Loading…" : "Account")}
              </h1>
              {user?.full_name && <p className="text-sm text-[var(--muted)]">{user.email}</p>}
            </div>
          </div>
          {user && (
            <p className="mt-1 text-xs text-[var(--muted)]">
              Member since {new Date(user.created_at).toLocaleDateString()} ·{" "}
              {user.login_count} total logins
              {user.auth_provider === "google" ? " · Google account" : ""}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#303336] bg-[#141618] px-4 py-2 text-sm font-medium text-[#F5F5F5] transition hover:border-[#F16C6C]/40 hover:bg-[#F16C6C]/10 hover:text-[#F16C6C]"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="font-display text-lg font-semibold">
            Your Recent Login Activity
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Only your own sign-in records are visible to your account.
          </p>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {activity.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[var(--muted)]">
              {loading ? "Loading login history…" : loadError || "No recent logins recorded."}
            </p>
          ) : (
            activity.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--paper)] text-[var(--muted)]">
                    {item.device_type === "Mobile" ? (
                      <Smartphone className="h-4 w-4" />
                    ) : item.device_type === "Tablet" ? (
                      <Tablet className="h-4 w-4" />
                    ) : (
                      <Monitor className="h-4 w-4" />
                    )}
                  </span>
                  <div>
                    <p className="font-medium text-[var(--ink)]">
                      {item.device_type} · {item.browser} ({item.os})
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {new Date(item.login_at).toLocaleString()} ·{" "}
                      {item.location || "Unavailable"} · {item.login_method || "Email OTP"}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-[var(--faint)]">
                  {item.id.slice(0, 8)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
