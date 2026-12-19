"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Download,
  Monitor,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";

interface AdminStats {
  totalUsers: number;
  totalLogins: number;
  newUsersToday: number;
  returningUsers: number;
  activeAccounts: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  google_id?: string | null;
  auth_provider?: "google" | "email-otp";
  email_verified: boolean;
  created_at: string;
  last_login_at: string | null;
  login_count: number;
  account_status: "active" | "suspended";
  role: "user" | "admin";
}

interface AdminActivityRow {
  id: string;
  user_id: string;
  email: string;
  login_at: string;
  login_type: "new" | "returning";
  login_method?: string;
  device_type: string;
  browser: string;
  os: string;
  ip_address: string | null;
  location: string | null;
  status: "success" | "failed";
}

interface OverviewDiagnostics {
  storageMode: "supabase" | "local";
  emailConfigured: boolean;
  emailProvider: "resend" | "smtp" | "none";
  googleConfigured: boolean;
  adminEmail: string;
  missingEnvVars: string[];
}

interface OverviewResponse {
  stats: AdminStats;
  users: AdminUserRow[];
  usersTotal: number;
  activity: AdminActivityRow[];
  activityTotal: number;
  page: number;
  pageSize: number;
  selectedUser: AdminUserRow | null;
  selectedUserHistory: AdminActivityRow[];
  diagnostics?: OverviewDiagnostics;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DeviceIcon({ type }: { type: string }) {
  if (type === "Mobile") return <Smartphone className="h-3.5 w-3.5" />;
  if (type === "Tablet") return <Tablet className="h-3.5 w-3.5" />;
  return <Monitor className="h-3.5 w-3.5" />;
}

export default function AdminDashboard() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loginType, setLoginType] = useState<"all" | "new" | "returning">("all");
  const [sort, setSort] = useState<"latest_login" | "created_at" | "login_count">(
    "latest_login",
  );
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [updatingUserId, setUpdatingUserId] = useState("");

  const buildQueryString = useCallback(
    (includeUserId = true) => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (loginType !== "all") params.set("loginType", loginType);
      params.set("sort", sort);
      params.set("page", String(page));
      params.set("pageSize", "12");
      if (includeUserId && selectedUserId) params.set("userId", selectedUserId);
      return params.toString();
    },
    [search, dateFrom, dateTo, loginType, sort, page, selectedUserId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/overview?${buildQueryString(true)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not load admin dashboard.");
        return;
      }
      setData(json as OverviewResponse);
    } catch {
      setError("Network error loading admin data.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    void load();
  }, [load]);

  async function setAccountStatus(user: AdminUserRow) {
    const accountStatus = user.account_status === "active" ? "suspended" : "active";
    setUpdatingUserId(user.id);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not update account status.");
        return;
      }
      await load();
    } catch {
      setError("Network error updating account status.");
    } finally {
      setUpdatingUserId("");
    }
  }

  const totalPages = Math.max(
    1,
    Math.ceil(
      Math.max(data?.usersTotal ?? 0, data?.activityTotal ?? 0) /
        (data?.pageSize || 12),
    ),
  );

  return (
    <div className="animate-fade-up space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-1 inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
            Administrator console
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Users &amp; Login Activity
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Restricted to authorized admin account{" "}
            <span className="font-medium text-[var(--ink)]">
              contact.codepalette@gmail.com
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#303336] bg-[#202326] px-3.5 py-2 text-sm font-medium text-[#F5F5F5] transition hover:border-[#3E4246] hover:bg-[#282B2E] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <a
            href={`/api/admin/export?${buildQueryString(false)}`}
            className="btn-ink inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#F16C6C]/30 bg-[#F16C6C]/10 px-4 py-3 text-sm text-[#F16C6C]"
        >
          {error}
        </div>
      )}

      {data?.diagnostics &&
        (!data.diagnostics.emailConfigured ||
          data.diagnostics.storageMode !== "supabase") && (
          <div className="rounded-[14px] border border-[#D9F238]/30 bg-[#202326] p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <p className="text-[13px] font-semibold text-[#D9F238]">
                  Server Delivery &amp; Storage Diagnostics
                </p>
                <p className="text-[13px] text-[#A1A1AA]">
                  Email OTP &amp; Admin Alert provider:{" "}
                  <span className="font-medium text-[#F5F5F5]">
                    {data.diagnostics.emailConfigured
                      ? data.diagnostics.emailProvider.toUpperCase()
                      : "Not configured (visitors cannot receive OTP emails yet)"}
                  </span>{" "}
                  · Database:{" "}
                  <span className="font-medium text-[#F5F5F5]">
                    {data.diagnostics.storageMode === "supabase"
                      ? "Supabase Postgres"
                      : "Local JSON store (.data/codepalette-auth.json)"}
                  </span>{" "}
                  · Alert recipient:{" "}
                  <span className="font-medium text-[#F5F5F5]">
                    {data.diagnostics.adminEmail}
                  </span>
                </p>
                {data.diagnostics.missingEnvVars.length > 0 && (
                  <p className="text-[12px] text-[#71717A]">
                    Unset environment variables:{" "}
                    <span className="font-mono text-[#A1A1AA]">
                      {data.diagnostics.missingEnvVars.join(", ")}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Overview cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: "Registered users",
            value: data?.stats.totalUsers ?? 0,
            icon: Users,
          },
          {
            label: "Successful logins",
            value: data?.stats.totalLogins ?? 0,
            icon: Activity,
          },
          {
            label: "New users today",
            value: data?.stats.newUsersToday ?? 0,
            icon: UserPlus,
          },
          {
            label: "Returning logins",
            value: data?.stats.returningUsers ?? 0,
            icon: UserCheck,
          },
          {
            label: "Active accounts",
            value: data?.stats.activeAccounts ?? 0,
            icon: ShieldCheck,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card p-4 sm:p-5">
              <div className="flex items-center justify-between text-[var(--muted)]">
                <span className="text-xs font-medium">{card.label}</span>
                <Icon className="h-4 w-4 text-[var(--accent)]" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-[var(--ink)]">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <section className="card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--faint)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by user email…"
              className="field w-full py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Filter from date"
            className="field px-3 py-2 text-sm"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Filter to date"
            className="field px-3 py-2 text-sm"
          />

          <div className="flex gap-2">
            <select
              value={loginType}
              onChange={(e) => {
                setLoginType(e.target.value as "all" | "new" | "returning");
                setPage(1);
              }}
              aria-label="Filter user type"
              className="field w-full px-2.5 py-2 text-sm"
            >
              <option value="all">All types</option>
              <option value="new">New users</option>
              <option value="returning">Returning</option>
            </select>

            <select
              value={sort}
              onChange={(e) => {
                setSort(
                  e.target.value as
                    | "latest_login"
                    | "created_at"
                    | "login_count",
                );
                setPage(1);
              }}
              aria-label="Sort users"
              className="field w-full px-2.5 py-2 text-sm"
            >
              <option value="latest_login">Latest login</option>
              <option value="created_at">Newest account</option>
              <option value="login_count">Most logins</option>
            </select>
          </div>
        </div>
      </section>

      {/* Users Management Table */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold">
              User Management
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {data?.usersTotal ?? 0} matching accounts
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--paper)] text-xs uppercase tracking-wider text-[var(--faint)]">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-4 py-3">User ID</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3">Total Logins</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">History</th>
                <th className="px-5 py-3 text-right">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(data?.users ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-8 text-center text-[var(--muted)]"
                  >
                    {loading ? "Loading users…" : "No users found."}
                  </td>
                </tr>
              ) : (
                data?.users.map((u) => (
                  <tr key={u.id} className="hover:bg-black/[0.015]">
                    <td className="px-5 py-3.5 font-medium text-[var(--ink)]">
                      <div className="flex items-center gap-2.5">
                        {u.avatar_url ? (
                          <img src={u.avatar_url} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full object-cover" />
                        ) : (
                          <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--paper)] text-xs font-semibold text-[var(--muted)]">{(u.full_name || u.email).slice(0, 1).toUpperCase()}</span>
                        )}
                        <span>
                          <span className="block">{u.full_name || u.email}</span>
                          {u.full_name && <span className="block text-xs font-normal text-[var(--muted)]">{u.email}</span>}
                          {u.role === "admin" && <span className="ml-1 rounded border border-[#D9F238]/30 bg-[#D9F238]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#D9F238]">Admin</span>}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[var(--muted)]">
                      {u.id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {formatDateTime(u.created_at)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {formatDateTime(u.last_login_at)}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums font-medium">
                      {u.login_count}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          u.account_status === "active"
                            ? "border-[#35C98A]/30 bg-[#35C98A]/10 text-[#35C98A]"
                            : "border-[#F16C6C]/30 bg-[#F16C6C]/10 text-[#F16C6C]"
                        }`}
                      >
                        {u.account_status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedUserId(u.id)}
                        className="rounded-lg border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:bg-black/[0.04]"
                      >
                        View history
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {u.role === "admin" ? <span className="text-xs text-[var(--faint)]">Protected</span> : (
                        <button type="button" disabled={updatingUserId === u.id} onClick={() => void setAccountStatus(u)} className={`rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${u.account_status === "active" ? "border-[#F16C6C]/30 text-[#F16C6C] hover:bg-[#F16C6C]/10" : "border-[#35C98A]/30 text-[#35C98A] hover:bg-[#35C98A]/10"}`}>
                          {updatingUserId === u.id ? "Saving…" : u.account_status === "active" ? "Disable" : "Reactivate"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Login Activity Table */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold">
              Recent Login Activity
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {data?.activityTotal ?? 0} recorded login events
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--paper)] text-xs uppercase tracking-wider text-[var(--faint)]">
              <tr>
                <th className="px-5 py-3">User Email</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">Browser</th>
                <th className="px-4 py-3">OS</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-5 py-3">Event ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(data?.activity ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-8 text-center text-[var(--muted)]"
                  >
                    {loading ? "Loading activity…" : "No login activity found."}
                  </td>
                </tr>
              ) : (
                data?.activity.map((ev) => (
                  <tr key={ev.id} className="hover:bg-black/[0.015]">
                    <td className="px-5 py-3.5 font-medium text-[var(--ink)]">
                      {ev.email}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {formatDateTime(ev.login_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          ev.login_type === "new"
                            ? "bg-sky-50 text-sky-700"
                            : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {ev.login_type === "new" ? "New User" : "Returning"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {ev.login_method || "Email OTP"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <DeviceIcon type={ev.device_type} />
                        {ev.device_type}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {ev.browser}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {ev.os}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {ev.location || "Unavailable"}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[var(--muted)]">
                      {ev.id.slice(0, 8)}…
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-3 text-xs text-[var(--muted)]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 font-medium text-[var(--ink)] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 font-medium text-[var(--ink)] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Individual User History Modal */}
      {selectedUserId && data?.selectedUser && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setSelectedUserId("")}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="User login history"
            className="card max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-semibold">
                  {data.selectedUser.email}
                </h3>
                <p className="mt-0.5 font-mono text-xs text-[var(--muted)]">
                  ID: {data.selectedUser.id} · {data.selectedUser.login_count} logins
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId("")}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-lg text-[#A1A1AA] hover:bg-[#282B2E] hover:text-[#F5F5F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              {data.selectedUserHistory.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--muted)]">
                  No login events recorded for this user.
                </p>
              ) : (
                data.selectedUserHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--paper)] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[var(--ink)]">
                        {formatDateTime(item.login_at)} ·{" "}
                        {item.login_type === "new" ? "New User" : "Returning"}
                      </p>
                      <p className="text-[var(--muted)]">
                        {item.device_type} · {item.browser} · {item.os} ·{" "}
                        {item.location || "Unavailable"}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--faint)]">
                      {item.id.slice(0, 8)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
