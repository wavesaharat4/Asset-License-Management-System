import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/jwt";

const ADMIN_ONLY_PREFIXES = [
  "/dashboard",
  "/office-assets",
  "/licenses",
  "/users",
  "/categories",
  "/alerts",
  "/master-data",
];

function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/cron/") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  );
}

function isAdminOnlyPath(pathname: string): boolean {
  if (pathname === "/hardware") return true;
  return ADMIN_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Let API routes handle their own 401/403 JSON responses
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = token ? await verifySessionToken(token) : null;

  if (!user) {
    const loginUrl = new URL("/login", request.url);
    const callbackTarget = `${pathname}${search}`;
    if (callbackTarget && callbackTarget !== "/") {
      loginUrl.searchParams.set("callbackUrl", callbackTarget);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/") {
    const target = user.role === "ADMIN" ? "/dashboard" : "/my-assets";
    return NextResponse.redirect(new URL(target, request.url));
  }

  // USER role cannot access Admin management pages (can still view /hardware/[id] QR scan page)
  if (user.role === "USER" && isAdminOnlyPath(pathname)) {
    return NextResponse.redirect(new URL("/my-assets", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
