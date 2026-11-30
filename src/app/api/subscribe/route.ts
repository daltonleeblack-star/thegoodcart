import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { INTERESTS, NEWSLETTERS } from "@/lib/constants";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { mlIsConnected, upsertSubscriber } from "@/lib/email/mailerlite";

const CONSENT_TEXT = "Yes, email me The Weekly Cart and deal alerts from The Good Cart. Unsubscribe anytime.";
const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  firstName: z.string().trim().max(60).optional().nullable(),
  consent: z.literal(true, { message: "Please tick the box to confirm you'd like our emails." }),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length).default([]),
  newsletters: z.array(z.enum(Object.keys(NEWSLETTERS) as [string, ...string[]])).default(["WEEKLY_CART"]),
  source: z.string().max(120).regex(/^[a-z0-9:_-]+$/i).default("unknown"),
  website: z.string().max(0).optional().nullable(), // honeypot
});

export async function POST(req: NextRequest) {
  if (!rateLimit(`sub:${clientIp(req.headers)}`, 6, 10 * 60_000).ok) return NextResponse.json({ error: "Too many signups from this connection. Please try again shortly." }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json({ error: issue.path[0] === "email" ? "Please enter a valid email address." : issue.message }, { status: 400 });
  }
  const b = parsed.data;
  const existing = await db.subscriber.findUnique({ where: { email: b.email } });
  if (existing?.status === "SUPPRESSED") return NextResponse.json({ error: "We can't add this address. Please contact us if you think that's a mistake." }, { status: 409 });

  const tags = [...new Set([...(existing ? JSON.parse(existing.tags) : []), `source:${b.source}`, ...b.newsletters.map((n) => `newsletter:${n}`)])];
  const interests = [...new Set([...(existing ? JSON.parse(existing.interests) : []), ...b.interests])];
  const now = new Date();
  // A fresh, explicit opt-in (this form) is the only way an unsubscribed address becomes active again.
  const sub = await db.subscriber.upsert({
    where: { email: b.email },
    update: { firstName: b.firstName || existing?.firstName, interests: JSON.stringify(interests), tags: JSON.stringify(tags), consent: true, consentAt: now, consentText: CONSENT_TEXT, status: "ACTIVE", unsubscribedAt: null, syncStatus: "PENDING" },
    create: { email: b.email, firstName: b.firstName || null, source: b.source, consent: true, consentAt: now, consentText: CONSENT_TEXT, interests: JSON.stringify(interests), tags: JSON.stringify(tags) },
  });

  if (await mlIsConnected()) {
    try {
      const id = await upsertSubscriber({ email: sub.email, firstName: sub.firstName, interests, newsletters: b.newsletters, consentAt: now, freshOptIn: true });
      await db.subscriber.update({ where: { id: sub.id }, data: { espContactId: id, syncStatus: "SYNCED", lastSyncedAt: new Date(), syncError: null } });
    } catch (e) {
      await db.subscriber.update({ where: { id: sub.id }, data: { syncStatus: "ERROR", syncError: e instanceof Error ? e.message.slice(0, 300) : "sync failed" } });
    }
  }
  return NextResponse.json({ ok: true, message: existing?.status === "ACTIVE" ? "You're already subscribed. We've updated your preferences." : "You're on the list. Watch your inbox for The Weekly Cart." });
}
