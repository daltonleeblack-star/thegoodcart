import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { raiseAlert } from "@/lib/log";

const Body = z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email(), topic: z.string().max(80).optional(), message: z.string().trim().min(5).max(4000), website: z.string().max(0).optional() });

export async function POST(req: NextRequest) {
  if (!rateLimit(`contact:${clientIp(req.headers)}`, 5, 60 * 60_000).ok) return NextResponse.json({ error: "Please try again later." }, { status: 429 });
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Please fill in your name, a valid email and a message." }, { status: 400 });
  const { website: _hp, ...data } = p.data;
  const m = await db.contactMessage.create({ data });
  await raiseAlert({ severity: "INFO", type: "FEEDBACK", message: `New contact message: ${data.topic ?? "General"} from ${data.name}.`, entityType: "ContactMessage", entityId: m.id });
  return NextResponse.json({ ok: true });
}
