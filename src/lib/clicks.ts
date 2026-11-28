import { cookies, headers } from "next/headers";
import { createId } from "./id";
import { db } from "./db";
import { privacyHash } from "./crypto";
import { looksLikeBot, resolveDestination } from "./tracking";
import { hostOf } from "./utils";

/** Records a click and returns the destination. Tracking params on affiliate URLs pass through untouched. */
export async function recordClick(opts: { dealId?: string; retailerSlug?: string; src?: string | null }) {
  const h = await headers();
  const c = await cookies();
  const ua = h.get("user-agent");
  const isBot = looksLikeBot(ua);
  const visitorId = c.get("gc_consent")?.value === "all" ? c.get("gc_vid")?.value ?? null : null;

  let retailer: { id: string; websiteUrl: string | null; isActive: boolean } | null = null;
  let deal: Awaited<ReturnType<typeof loadDeal>> = null;
  if (opts.dealId) {
    deal = await loadDeal(opts.dealId);
    if (!deal) return null;
    retailer = deal.retailer;
  } else if (opts.retailerSlug) {
    retailer = await db.retailer.findFirst({ where: { slug: opts.retailerSlug, isActive: true }, select: { id: true, websiteUrl: true, isActive: true } });
    if (!retailer) return null;
  }
  if (!retailer) return null;

  // Retailer-level links use the primary active program for that retailer.
  const fallbackProgram = deal?.program ? null : await db.affiliateProgram.findFirst({ where: { retailerId: retailer.id, programStatus: "ACTIVE" }, orderBy: { isPrimary: "desc" }, include: { integration: true } });
  const program = deal?.program ?? fallbackProgram;
  const integration = deal?.integration ?? fallbackProgram?.integration ?? null;
  const clickId = createId();
  const dest = resolveDestination({ dealTrackingUrl: deal?.trackingUrl, dealOriginalUrl: deal?.originalUrl, retailerUrl: retailer.websiteUrl, program, integration, clickId });
  if (!dest.url) return null;

  // An ended deal must not send shoppers to a dead offer; send them to the deal page instead.
  if (deal) {
    const now = new Date();
    const live = deal.status === "PUBLISHED" && (!deal.startsAt || deal.startsAt <= now) && (!deal.endsAt || deal.endsAt > now);
    if (!live) return { url: `/deal/${deal.slug}`, internal: true };
  }

  await db.click.create({
    data: {
      id: clickId, dealId: deal?.id, retailerId: retailer.id, integrationId: integration?.id ?? null, programId: program?.id ?? null, visitorId,
      page: opts.src?.slice(0, 120) ?? null, referrerHost: hostOf(h.get("referer")), destinationHost: hostOf(dest.url),
      userAgentHash: ua ? privacyHash(ua) : null, isBot,
    },
  });
  if (deal && !isBot) await db.deal.update({ where: { id: deal.id }, data: { clickCount: { increment: 1 } } });
  return { url: dest.url, internal: false, kind: dest.kind };
}

function loadDeal(id: string) {
  return db.deal.findUnique({ where: { id }, include: { retailer: { select: { id: true, websiteUrl: true, isActive: true } }, program: true, integration: true } });
}
