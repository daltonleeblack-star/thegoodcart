import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { looksLikeBot } from "@/lib/tracking";
import { hostOf } from "@/lib/utils";
import { clientIp, rateLimit } from "@/lib/ratelimit";

function classifySource(ref: string | null, search: string, selfHost: string | null): string {
  const q = new URLSearchParams(search || "");
  const medium = q.get("utm_medium")?.toLowerCase();
  if (medium === "email" || /mailerlite|constantcontact/.test(q.get("utm_source") ?? "")) return "email";
  if (medium && /cpc|paid|ppc/.test(medium)) return "paid";
  const host = hostOf(ref);
  if (!host || host === selfHost) return "direct";
  if (/google\.|bing\.|duckduckgo\.|yahoo\.|ecosia\.|brave\./.test(host)) return "organic";
  if (/facebook\.|instagram\.|pinterest\.|t\.co$|twitter\.|x\.com|reddit\.|tiktok\.|linkedin\./.test(host)) return "social";
  return "referral";
}

export async function POST(req: NextRequest) {
  if (looksLikeBot(req.headers.get("user-agent"))) return new NextResponse(null, { status: 204 });
  if (!rateLimit(`pv:${clientIp(req.headers)}`, 120, 60_000).ok) return new NextResponse(null, { status: 204 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.path !== "string") return new NextResponse(null, { status: 204 });
  const consent = req.cookies.get("gc_consent")?.value === "all";
  const ref = typeof b.referrer === "string" ? b.referrer : null;
  await db.pageView.create({
    data: {
      path: b.path.slice(0, 300), pageType: typeof b.pageType === "string" ? b.pageType.slice(0, 30) : null, entityId: typeof b.entityId === "string" ? b.entityId.slice(0, 40) : null,
      source: classifySource(ref, b.search, req.nextUrl.host), referrerHost: hostOf(ref), visitorId: consent ? req.cookies.get("gc_vid")?.value ?? null : null,
    },
  });
  if (b.pageType === "deal" && b.entityId) await db.deal.update({ where: { id: b.entityId }, data: { viewCount: { increment: 1 } } }).catch(() => {});
  return new NextResponse(null, { status: 204 });
}
