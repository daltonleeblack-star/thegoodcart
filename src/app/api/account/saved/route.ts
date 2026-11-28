import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ ok: true, synced: false });
  const b = await req.json().catch(() => ({}));
  if (!["DEAL", "RETAILER"].includes(b.kind) || typeof b.id !== "string") return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (b.saved) await db.savedItem.upsert({ where: { userId_kind_refId: { userId: user.id, kind: b.kind, refId: b.id } }, update: {}, create: { userId: user.id, kind: b.kind, refId: b.id } });
  else await db.savedItem.deleteMany({ where: { userId: user.id, kind: b.kind, refId: b.id } });
  return NextResponse.json({ ok: true, synced: true });
}
