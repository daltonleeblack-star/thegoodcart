import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!rateLimit(`copy:${clientIp(req.headers)}:${id}`, 5, 60_000).ok) return NextResponse.json({ ok: true });
  const body = await req.json().catch(() => ({}));
  if (body.type === "copy") await db.deal.update({ where: { id }, data: { copyCount: { increment: 1 } } }).catch(() => {});
  return NextResponse.json({ ok: true });
}
