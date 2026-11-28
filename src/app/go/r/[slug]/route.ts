import { NextResponse, type NextRequest } from "next/server";
import { recordClick } from "@/lib/clicks";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await recordClick({ retailerSlug: slug, src: req.nextUrl.searchParams.get("src") });
  if (!res) return NextResponse.redirect(new URL(`/retailers/${slug}`, req.url), 302);
  const r = NextResponse.redirect(res.internal ? new URL(res.url, req.url) : res.url, 302);
  r.headers.set("X-Robots-Tag", "noindex, nofollow");
  r.headers.set("Cache-Control", "no-store");
  return r;
}
