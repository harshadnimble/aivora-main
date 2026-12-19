import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  isAdminEmail,
  verifySessionToken,
} from "@/lib/sessionToken";

const PUBLIC_PATHS = new Set([
  "/login",
  "/icon",
  "/opengraph-image",
  "/manifest.webmanifest",
  "/robots.txt",
  "/sitemap.xml",
]);

function isPublicPath(pathname: string): boolean {
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/login/")
  ) {
    return true;
  }
  if (PUBLIC_PATHS.has(pathname)) {
    return true;
  }
  // Allow static files from public/ (e.g. pdf.worker.min.mjs, images, fonts)
  return /\.[a-zA-Z0-9]+$/.test(pathname);
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (isPublicPath(pathname)) {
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
    if (target && target !== "/") {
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

