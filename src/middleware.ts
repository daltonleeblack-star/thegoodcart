import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

const STAFF = ["OWNER", "ADMIN", "EDITOR", "ANALYST"];

/** First line of defense for /admin. Every admin page and action also re-checks role server-side. */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const s = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    if (!s || !STAFF.includes(s.role)) {
      const url = new URL("/admin/login", req.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/admin")) { res.headers.set("X-Robots-Tag", "noindex, nofollow"); res.headers.set("Cache-Control", "no-store"); }
  return res;
}

export const config = { matcher: ["/admin/:path*"] };
