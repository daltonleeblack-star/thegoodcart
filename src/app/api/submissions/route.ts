import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { privacyHash } from "@/lib/crypto";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { raiseAlert } from "@/lib/log";

const Body = z.object({
  retailerName: z.string().trim().min(2).max(120), code: z.string().trim().max(40).optional(), description: z.string().trim().min(5).max(1000),
  url: z.string().trim().url().max(500).optional().or(z.literal("")), expiresOn: z.string().max(20).optional(), email: z.string().email().optional().or(z.literal("")),
  website: z.string().max(0).optional(),
});

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  if (!rateLimit(`submit:${ip}`, 5, 60 * 60_000).ok) return NextResponse.json({ error: "Thanks! You've sent several already; please try again later." }, { status: 429 });
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Please add the store name and a short description of the deal." }, { status: 400 });
  const s = await db.dealSubmission.create({ data: { retailerName: p.data.retailerName, code: p.data.code || null, description: p.data.description, url: p.data.url || null, expiresOn: p.data.expiresOn || null, email: p.data.email || null, ipHash: privacyHash(ip) } });
  await raiseAlert({ severity: "INFO", type: "FEEDBACK", message: `New deal submission for ${s.retailerName}.`, entityType: "DealSubmission", entityId: s.id });
  return NextResponse.json({ ok: true });
}
