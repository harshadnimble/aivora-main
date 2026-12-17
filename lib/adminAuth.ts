import { cookies } from "next/headers";
import { localGetUserById } from "@/lib/localAuthDb";
import {
  SESSION_COOKIE,
  isAdminEmail,
  verifySessionToken,
  type VerifiedSession,
} from "@/lib/sessionToken";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabaseServer";

export async function getServerSession(): Promise<VerifiedSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;

  try {
    if (!isSupabaseConfigured()) {
      const user = await localGetUserById(session.userId);
      return user?.account_status === "active" ? session : null;
    }

    const { data: user, error } = await getSupabaseAdmin()
      .from("users")
      .select("account_status")
      .eq("id", session.userId)
      .maybeSingle<{ account_status: string }>();
    return !error && user?.account_status === "active" ? session : null;
  } catch {
    return null;
  }
}

export async function requireAdminSession(): Promise<
  | { ok: true; session: VerifiedSession }
  | { ok: false; status: 401 | 403; error: string }
> {
  const session = await getServerSession();
  if (!session) {
    return { ok: false, status: 401, error: "Authentication required." };
  }

  if (!isAdminEmail(session.email) || session.role !== "admin") {
    return {
      ok: false,
      status: 403,
      error: "Administrator access is restricted to the authorized owner account.",
    };
  }

  if (!isSupabaseConfigured()) {
    const localUser = await localGetUserById(session.userId);
    if (
      !localUser ||
      !isAdminEmail(localUser.email) ||
      localUser.role !== "admin" ||
      localUser.account_status !== "active"
    ) {
      return { ok: false, status: 403, error: "Administrator access denied." };
    }
    return { ok: true, session };
  }

  const supabase = getSupabaseAdmin();
  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, role, account_status")
    .eq("id", session.userId)
    .maybeSingle<{
      id: string;
      email: string;
      role: string;
      account_status: string;
    }>();

  if (
    error ||
    !user ||
    !isAdminEmail(user.email) ||
    user.role !== "admin" ||
    user.account_status !== "active"
  ) {
    return {
      ok: false,
      status: 403,
      error: "Administrator access denied.",
    };
  }

  return { ok: true, session };
}
