import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminAuth";
import { getEmailConfigDiagnostics } from "@/lib/emailService";
import { localQueryAdminOverview } from "@/lib/localAuthDb";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  type DbLoginActivity,
  type DbUser,
} from "@/lib/supabaseServer";

export const runtime = "nodejs";

function sanitizeSearch(input: string | null): string {
  return (input ?? "").replace(/[%_,]/g, "").trim().slice(0, 120);
}

export async function GET(req: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { searchParams } = new URL(req.url);
  const search = sanitizeSearch(searchParams.get("search"));
  const dateFrom = searchParams.get("dateFrom")?.trim() || "";
  const dateTo = searchParams.get("dateTo")?.trim() || "";
  const loginType = searchParams.get("loginType") || "all";
  const sort = searchParams.get("sort") || "latest_login";
  const userId = searchParams.get("userId")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(
    50,
    Math.max(5, Number(searchParams.get("pageSize") || 15) || 15),
  );
  const fromIdx = (page - 1) * pageSize;
  const toIdx = fromIdx + pageSize - 1;

  const emailDiag = getEmailConfigDiagnostics();
  const googleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
  const supabaseConfigured = isSupabaseConfigured();
  const missingEnvVars = [
    ...emailDiag.missingVars,
    ...(supabaseConfigured ? [] : ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]),
    ...(googleConfigured ? [] : ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]),
  ];
  const diagnostics = {
    storageMode: supabaseConfigured ? ("supabase" as const) : ("local" as const),
    emailConfigured: emailDiag.configured,
    emailProvider: emailDiag.provider,
    googleConfigured,
    adminEmail: emailDiag.adminEmail,
    missingEnvVars,
  };

  if (!supabaseConfigured) {
    const localOverview = await localQueryAdminOverview({
      search,
      dateFrom,
      dateTo,
      loginType,
      sort,
      userId,
      page,
      pageSize,
    });
    return NextResponse.json(
      { ...localOverview, diagnostics },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = getSupabaseAdmin();
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayIso = todayStart.toISOString();

  // Overview stats
  const [
    totalUsersRes,
    totalLoginsRes,
    newUsersTodayRes,
    returningEventsRes,
    activeAccountsRes,
  ] = await Promise.all([
    supabase.from("users").select("id", { count: "exact", head: true }),
    supabase
      .from("login_activity")
      .select("id", { count: "exact", head: true })
      .eq("status", "success"),
    supabase
      .from("users")
      .select("id", { count: "exact", head: true })
      .gte("created_at", todayIso),
    supabase
      .from("login_activity")
      .select("id", { count: "exact", head: true })
      .eq("login_type", "returning")
      .eq("status", "success"),
    supabase
      .from("users")
      .select("id", { count: "exact", head: true })
      .eq("account_status", "active"),
  ]);

  // Users query
  let usersQuery = supabase
    .from("users")
    .select("*", { count: "exact" });

  if (search) {
    usersQuery = usersQuery.ilike("email", `%${search}%`);
  }
  if (loginType === "new") {
    usersQuery = usersQuery.lte("login_count", 1);
  } else if (loginType === "returning") {
    usersQuery = usersQuery.gt("login_count", 1);
  }

  if (sort === "created_at") {
    usersQuery = usersQuery.order("created_at", { ascending: false });
  } else if (sort === "login_count") {
    usersQuery = usersQuery.order("login_count", { ascending: false });
  } else {
    usersQuery = usersQuery.order("last_login_at", {
      ascending: false,
      nullsFirst: false,
    });
  }

  usersQuery = usersQuery.range(fromIdx, toIdx);

  // Activity query
  let activityQuery = supabase
    .from("login_activity")
    .select("*", { count: "exact" })
    .order("login_at", { ascending: false });

  if (search) {
    activityQuery = activityQuery.ilike("email", `%${search}%`);
  }
  if (loginType === "new" || loginType === "returning") {
    activityQuery = activityQuery.eq("login_type", loginType);
  }
  if (dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    activityQuery = activityQuery.gte("login_at", `${dateFrom}T00:00:00.000Z`);
  }
  if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    activityQuery = activityQuery.lte("login_at", `${dateTo}T23:59:59.999Z`);
  }
  activityQuery = activityQuery.range(fromIdx, toIdx);

  const [usersRes, activityRes] = await Promise.all([
    usersQuery.returns<DbUser[]>(),
    activityQuery.returns<DbLoginActivity[]>(),
  ]);

  const queryError = usersRes.error || activityRes.error ||
    totalUsersRes.error || totalLoginsRes.error || newUsersTodayRes.error ||
    returningEventsRes.error || activeAccountsRes.error;
  if (queryError) {
    console.error("[CodePalette] Admin overview query failed:", queryError.message);
    return NextResponse.json(
      { error: "Could not load login records. Check the database connection and schema." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  let selectedUser: DbUser | null = null;
  let selectedUserHistory: DbLoginActivity[] = [];
  if (userId) {
    const [uRes, hRes] = await Promise.all([
      supabase.from("users").select("*").eq("id", userId).maybeSingle<DbUser>(),
      supabase
        .from("login_activity")
        .select("*")
        .eq("user_id", userId)
        .order("login_at", { ascending: false })
        .limit(50)
        .returns<DbLoginActivity[]>(),
    ]);
    const detailError = uRes.error || hRes.error;
    if (detailError) {
      console.error("[CodePalette] Admin user history query failed:", detailError.message);
      return NextResponse.json(
        { error: "Could not load this user's login history." },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }
    selectedUser = uRes.data ?? null;
    selectedUserHistory = hRes.data ?? [];
  }

  return NextResponse.json(
    {
      stats: {
        totalUsers: totalUsersRes.count ?? 0,
        totalLogins: totalLoginsRes.count ?? 0,
        newUsersToday: newUsersTodayRes.count ?? 0,
        returningUsers: returningEventsRes.count ?? 0,
        activeAccounts: activeAccountsRes.count ?? 0,
      },
      users: usersRes.data ?? [],
      usersTotal: usersRes.count ?? 0,
      activity: activityRes.data ?? [],
      activityTotal: activityRes.count ?? 0,
      page,
      pageSize,
      selectedUser,
      selectedUserHistory,
      diagnostics,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
