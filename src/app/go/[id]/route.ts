import { NextResponse, type NextRequest } from "next/server";
import { recordClick } from "@/lib/clicks";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await recordClick({ dealId: id, src: req.nextUrl.searchParams.get("src") });
  if (!res) return NextResponse.redirect(new URL("/deals", req.url), 302);
  const target = res.internal ? new URL(res.url, req.url) : res.url;
  const r = NextResponse.redirect(target, 302);
  r.headers.set("X-Robots-Tag", "noindex, nofollow");
  r.headers.set("Cache-Control", "no-store");
  r.headers.set("Referrer-Policy", "no-referrer-when-downgrade");
  return r;
}
