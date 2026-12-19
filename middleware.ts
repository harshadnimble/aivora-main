import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  isAdminEmail,
  verifySessionToken,
} from "@/lib/sessionToken";

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // The tool catalog and browser-based tools are public. Only account and
  // admin pages require a signed-in session; keep auth configuration from
  // blocking visitors from opening free tools.
  if (!pathname.startsWith("/account") && !pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  let session = null;
  try {
    session = await verifySessionToken(token);
  } catch {
    session = null;
  }

  if (!session) {
    const loginUrl = new URL("/login", req.url);
    const target = `${pathname}${search}`;
    if (target) {
      loginUrl.searchParams.set("redirect", target);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (
    pathname.startsWith("/admin") &&
    (!isAdminEmail(session.email) || session.role !== "admin")
  ) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*"],
};
