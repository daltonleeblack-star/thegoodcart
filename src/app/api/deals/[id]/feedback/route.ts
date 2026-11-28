import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { privacyHash } from "@/lib/crypto";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { raiseAlert } from "@/lib/log";

const Body = z.object({ kind: z.enum(["WORKED", "DID_NOT_WORK", "EXPIRED", "OTHER"]), comment: z.string().max(500).optional().nullable() });

/** Shopper feedback feeds verification: it adjusts counters and score, and alerts editors. It never auto-verifies anything. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ip = clientIp(req.headers);
  if (!rateLimit(`fb:${ip}:${id}`, 3, 60 * 60_000).ok) return NextResponse.json({ error: "You've already sent feedback on this deal. Thanks!" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid feedback" }, { status: 400 });
  const deal = await db.deal.findUnique({ where: { id }, select: { id: true, title: true, expiredReports: true, workedNo: true } });
  if (!deal) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { kind, comment } = parsed.data;
  await db.dealFeedback.create({ data: { dealId: id, kind, comment: comment || null, ipHash: privacyHash(ip), visitorId: req.cookies.get("gc_vid")?.value ?? null } });
  await db.deal.update({
    where: { id },
    data: kind === "WORKED" ? { workedYes: { increment: 1 } } : kind === "DID_NOT_WORK" ? { workedNo: { increment: 1 } } : kind === "EXPIRED" ? { expiredReports: { increment: 1 } } : {},
  });
  if (kind === "EXPIRED" && deal.expiredReports + 1 >= 3) {
    await raiseAlert({ severity: "WARNING", type: "FEEDBACK", message: `${deal.expiredReports + 1} shoppers report "${deal.title}" has expired.`, entityType: "Deal", entityId: id, dedupeKey: `expired-reports:${id}` });
  }
  return NextResponse.json({ ok: true });
}
