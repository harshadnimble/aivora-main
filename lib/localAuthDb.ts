import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ParsedRequestContext } from "@/lib/deviceParser";
import { isAdminEmail } from "@/lib/sessionToken";
import type { DbLoginActivity, DbUser, LoginProfile } from "@/lib/supabaseServer";

export interface LocalOtpChallenge {
  id: string;
  email: string;
  otp_hash: string;
  expires_at: string;
  attempts: number;
  used_at: string | null;
  ip_address: string | null;
  created_at: string;
}

interface LocalAuthStoreData {
  users: DbUser[];
  login_activity: DbLoginActivity[];
  otp_challenges: LocalOtpChallenge[];
}

const WORKSPACE_DATA_DIR = path.join(process.cwd(), ".data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "codepalette-auth");
let resolvedDataDir: string | null = null;

async function getDataFilePath(): Promise<string> {
  if (!resolvedDataDir) {
    try {
      await fs.mkdir(WORKSPACE_DATA_DIR, { recursive: true });
      resolvedDataDir = WORKSPACE_DATA_DIR;
    } catch {
      await fs.mkdir(TMP_DATA_DIR, { recursive: true });
      resolvedDataDir = TMP_DATA_DIR;
    }
  }
  return path.join(resolvedDataDir, "codepalette-auth.json");
}

// Serialize read-modify-write cycles inside the process
let writeChain: Promise<void> = Promise.resolve();

async function readStore(): Promise<LocalAuthStoreData> {
  try {
    const filePath = await getDataFilePath();
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalAuthStoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      login_activity: Array.isArray(parsed.login_activity)
        ? parsed.login_activity
        : [],
      otp_challenges: Array.isArray(parsed.otp_challenges)
        ? parsed.otp_challenges
        : [],
    };
  } catch {
    return { users: [], login_activity: [], otp_challenges: [] };
  }
}

async function writeStore(data: LocalAuthStoreData): Promise<void> {
  const filePath = await getDataFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpFile = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpFile, filePath);
}

function withStoreLock<T>(
  fn: (data: LocalAuthStoreData) => Promise<{ result: T; save?: boolean }>,
): Promise<T> {
  const next = writeChain.then(async () => {
    const data = await readStore();
    const { result, save } = await fn(data);
    if (save) await writeStore(data);
    return result;
  });
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export async function localRecordSuccessfulLogin(
  email: string,
  context: ParsedRequestContext,
  emailVerified: boolean,
  profile: LoginProfile = {},
): Promise<{
  user: DbUser;
  event: DbLoginActivity;
  loginType: "New User" | "Returning User";
}> {
  const normalized = email.trim().toLowerCase();
  const nowIso = new Date().toISOString();
  const expectedRole: "admin" | "user" = isAdminEmail(normalized)
    ? "admin"
    : "user";

  return withStoreLock(async (store) => {
    const existing = store.users.find(
      (u) => u.email.toLowerCase() === normalized,
    );
    if (existing && existing.account_status === "suspended") {
      throw new Error("This account has been suspended.");
    }

    let user: DbUser;
    let isNew = false;

    if (!existing) {
      isNew = true;
      user = {
        id: crypto.randomUUID(),
        email: normalized,
        full_name: profile.fullName ?? null,
        avatar_url: profile.avatarUrl ?? null,
        google_id: profile.googleId ?? null,
        auth_provider: profile.authProvider ?? "email-otp",
        email_verified: emailVerified,
        created_at: nowIso,
        last_login_at: nowIso,
        login_count: 1,
        account_status: "active",
        role: expectedRole,
      };
      store.users.push(user);
    } else {
      existing.email_verified = existing.email_verified || emailVerified;
      if (profile.fullName) existing.full_name = profile.fullName;
      if (profile.avatarUrl) existing.avatar_url = profile.avatarUrl;
      if (profile.googleId) existing.google_id = profile.googleId;
      if (profile.authProvider) existing.auth_provider = profile.authProvider;
      existing.last_login_at = nowIso;
      existing.login_count = (existing.login_count || 0) + 1;
      existing.role = expectedRole;
      user = existing;
    }

    const event: DbLoginActivity = {
      id: crypto.randomUUID(),
      user_id: user.id,
      email: normalized,
      login_at: nowIso,
      login_type: isNew ? "new" : "returning",
      login_method:
        profile.loginMethod || (profile.authProvider === "google" ? "Google" : "Email OTP"),
      device_type: context.deviceType,
      browser: context.browser,
      os: context.os,
      ip_address: context.ipAddress,
      location: context.location,
      status: "success",
    };
    store.login_activity.unshift(event);

    // Cap stored activity rows locally to prevent unbounded file growth
    if (store.login_activity.length > 5000) {
      store.login_activity = store.login_activity.slice(0, 5000);
    }

    return {
      result: {
        user: { ...user },
        event: { ...event },
        loginType: isNew ? "New User" : "Returning User",
      },
      save: true,
    };
  });
}

export async function localGetUserById(userId: string): Promise<DbUser | null> {
  const store = await readStore();
  return store.users.find((u) => u.id === userId) ?? null;
}

export async function localUpdateAccountStatus(
  userId: string,
  accountStatus: "active" | "suspended",
): Promise<DbUser | null> {
  return withStoreLock(async (store) => {
    const user = store.users.find((item) => item.id === userId);
    if (!user) return { result: null };
    if (user.role === "admin") throw new Error("Admin accounts cannot be disabled here.");
    user.account_status = accountStatus;
    return { result: { ...user }, save: true };
  });
}

export async function localGetUserHistory(userId: string): Promise<{
  user: DbUser | null;
  activity: Omit<DbLoginActivity, "ip_address">[];
}> {
  const store = await readStore();
  const user = store.users.find((u) => u.id === userId) ?? null;
  const activity = store.login_activity
    .filter((a) => a.user_id === userId)
    .slice(0, 25)
    .map(({ ip_address: _ip, ...rest }) => rest);
  return { user, activity };
}

export async function localQueryAdminOverview(params: {
  search: string;
  dateFrom: string;
  dateTo: string;
  loginType: string;
  sort: string;
  userId: string;
  page: number;
  pageSize: number;
}) {
  const store = await readStore();
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayMs = todayStart.getTime();

  const stats = {
    totalUsers: store.users.length,
    totalLogins: store.login_activity.filter((a) => a.status === "success")
      .length,
    newUsersToday: store.users.filter(
      (u) => new Date(u.created_at).getTime() >= todayMs,
    ).length,
    returningUsers: store.login_activity.filter(
      (a) => a.login_type === "returning" && a.status === "success",
    ).length,
    activeAccounts: store.users.filter((u) => u.account_status === "active")
      .length,
  };

  const searchLower = params.search.toLowerCase();

  let filteredUsers = store.users.filter((u) =>
    searchLower ? u.email.toLowerCase().includes(searchLower) : true,
  );
  if (params.loginType === "new") {
    filteredUsers = filteredUsers.filter((u) => u.login_count <= 1);
  } else if (params.loginType === "returning") {
    filteredUsers = filteredUsers.filter((u) => u.login_count > 1);
  }

  filteredUsers = [...filteredUsers].sort((a, b) => {
    if (params.sort === "created_at") {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
    if (params.sort === "login_count") {
      return b.login_count - a.login_count;
    }
    const aTime = a.last_login_at ? new Date(a.last_login_at).getTime() : 0;
    const bTime = b.last_login_at ? new Date(b.last_login_at).getTime() : 0;
    return bTime - aTime;
  });

  const filteredActivity = store.login_activity.filter((a) => {
    if (searchLower && !a.email.toLowerCase().includes(searchLower)) {
      return false;
    }
    if (
      (params.loginType === "new" || params.loginType === "returning") &&
      a.login_type !== params.loginType
    ) {
      return false;
    }
    if (params.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(params.dateFrom)) {
      if (a.login_at < `${params.dateFrom}T00:00:00.000Z`) return false;
    }
    if (params.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(params.dateTo)) {
      if (a.login_at > `${params.dateTo}T23:59:59.999Z`) return false;
    }
    return true;
  });

  const start = (params.page - 1) * params.pageSize;
  const end = start + params.pageSize;

  const selectedUser = params.userId
    ? (store.users.find((u) => u.id === params.userId) ?? null)
    : null;
  const selectedUserHistory = params.userId
    ? store.login_activity
        .filter((a) => a.user_id === params.userId)
        .slice(0, 50)
    : [];

  return {
    stats,
    users: filteredUsers.slice(start, end),
    usersTotal: filteredUsers.length,
    activity: filteredActivity.slice(start, end),
    activityTotal: filteredActivity.length,
    page: params.page,
    pageSize: params.pageSize,
    selectedUser,
    selectedUserHistory,
  };
}

export async function localExportActivity(params: {
  search: string;
  dateFrom: string;
  dateTo: string;
  loginType: string;
}): Promise<DbLoginActivity[]> {
  const res = await localQueryAdminOverview({
    ...params,
    sort: "latest_login",
    userId: "",
    page: 1,
    pageSize: 5000,
  });
  return res.activity;
}

export async function localWithOtpStore<T>(
  fn: (
    challenges: LocalOtpChallenge[],
    setChallenges: (next: LocalOtpChallenge[]) => void,
  ) => Promise<{ result: T; save?: boolean }>,
): Promise<T> {
  return withStoreLock(async (store) => {
    return fn(store.otp_challenges, (next) => {
      store.otp_challenges = next;
    });
  });
}
