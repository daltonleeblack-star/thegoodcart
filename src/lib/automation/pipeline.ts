import { db } from "@/lib/db";
import { logActivity, raiseAlert } from "@/lib/log";
import { parseJson } from "@/lib/json";
import { slugify } from "@/lib/utils";
import { computeScore } from "@/lib/deals";
import type { NormalizedPromotion } from "@/lib/affiliate/types";
import { categorize } from "./categorize";
import { cleanPromotion, fingerprint, type CleanPromotion } from "./normalize";
import { checkQuality, hasBlocking } from "./quality";

export type ImportStats = { received: number; created: number; updated: number; unchanged: number; proposed: number; duplicates: number; skipped: number; autoPublished: number; queuedForReview: number; newRetailers: number; errors: number };

/** Fields an import may change on an existing deal. Editorial fields (featured, verification, category lock…) are never touched. */
const SYNCED_FIELDS = ["title", "description", "code", "offerType", "isAutomatic", "freeShipping", "discountPercent", "discountAmount", "startsAt", "endsAt", "terms", "trackingUrl", "originalUrl", "isClearance"] as const;

async function uniqueSlug(base: string, model: "deal" | "retailer") {
  const root = slugify(base) || "item";
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${root}-${i + 1}` : root;
    const exists = model === "deal" ? await db.deal.findUnique({ where: { slug }, select: { id: true } }) : await db.retailer.findUnique({ where: { slug }, select: { id: true } });
    if (!exists) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

async function resolveRetailer(integrationId: string, integrationTrusted: boolean, p: CleanPromotion, stats: ImportStats) {
  const program = await db.affiliateProgram.findUnique({ where: { integrationId_advertiserId: { integrationId, advertiserId: p.advertiserId } }, include: { retailer: { include: { categories: true } } } });
  if (program) return { retailer: program.retailer, program };
  // Match an existing retailer by name before creating a new one (supports multiple programs per retailer).
  let retailer = await db.retailer.findFirst({ where: { OR: [{ slug: slugify(p.advertiserName) }, { name: p.advertiserName }] }, include: { categories: true } });
  if (!retailer) {
    retailer = await db.retailer.create({
      data: {
        name: p.advertiserName, slug: await uniqueSlug(p.advertiserName, "retailer"), websiteUrl: p.advertiserUrl ?? p.landingUrl ?? null,
        // New stores from untrusted sources stay hidden until an admin reviews the profile.
        isActive: integrationTrusted,
      },
      include: { categories: true },
    });
    stats.newRetailers++;
    await raiseAlert({ severity: "INFO", type: "DATA_QUALITY", message: `New retailer "${retailer.name}" was created by an import${integrationTrusted ? "" : " and is hidden until reviewed"}.`, entityType: "Retailer", entityId: retailer.id, dedupeKey: `new-retailer:${retailer.id}` });
  }
  const created = await db.affiliateProgram.create({
    data: { retailerId: retailer.id, integrationId, advertiserId: p.advertiserId, programStatus: "ACTIVE", source: "IMPORT", importedAt: new Date(), isPrimary: false },
  });
  return { retailer, program: { ...created, retailer } };
}

/**
 * Runs normalized promotions from any connector through: clean → resolve retailer/program → dedupe →
 * quality checks → categorize → publishing rules → write. Nothing is deleted; every change is logged.
 */
export async function importPromotions(integrationKey: string, promos: NormalizedPromotion[], log: (l: string) => void, opts: { sourceDetail?: string } = {}): Promise<ImportStats> {
  const integ = await db.integration.findUniqueOrThrow({ where: { key: integrationKey } });
  const stats: ImportStats = { received: promos.length, created: 0, updated: 0, unchanged: 0, proposed: 0, duplicates: 0, skipped: 0, autoPublished: 0, queuedForReview: 0, newRetailers: 0, errors: 0 };
  const now = new Date();
  const isDemoFeed = parseJson<Record<string, string>>(integ.settings, {}).demo === "true";

  for (const raw of promos) {
    try {
      const p = cleanPromotion(raw);
      if (!p.title || !p.advertiserName) { stats.skipped++; continue; }
      if (p.endsAt && p.endsAt <= now) { stats.skipped++; continue; } // never import already-expired offers

      const { retailer, program } = await resolveRetailer(integ.id, integ.isTrusted, p, stats);
      const fp = fingerprint(retailer.id, p);
      const existing = await db.deal.findFirst({ where: { integrationId: integ.id, externalId: p.externalId } });

      const flags = checkQuality({ ...p, originalUrl: p.landingUrl, hasProgramTemplate: !!program.trackingUrlTemplate });
      const incoming = {
        title: p.title, description: p.description, code: p.code, offerType: p.offerType, isAutomatic: p.isAutomatic, freeShipping: p.freeShipping,
        discountPercent: p.discountPercent, discountAmount: p.discountAmount, startsAt: p.startsAt, endsAt: p.endsAt, terms: p.terms,
        trackingUrl: p.trackingUrl, originalUrl: p.landingUrl, isClearance: p.isClearance,
      };

      if (existing) {
        const changes: Record<string, { from: unknown; to: unknown }> = {};
        for (const f of SYNCED_FIELDS) {
          const a = existing[f] instanceof Date ? (existing[f] as Date).toISOString() : existing[f];
          const b = incoming[f] instanceof Date ? (incoming[f] as Date).toISOString() : incoming[f];
          if ((a ?? null) !== (b ?? null)) changes[f] = { from: a ?? null, to: b ?? null };
        }
        if (!Object.keys(changes).length) { stats.unchanged++; await db.deal.update({ where: { id: existing.id }, data: { rawData: JSON.stringify(p.raw) } }); continue; }
        const isLive = existing.status === "PUBLISHED" || existing.status === "SCHEDULED";
        if (isLive && !integ.autoUpdateApproved) {
          // Don't silently change a live deal: stage the update for review.
          const existingFlags = parseJson<string[]>(existing.flags, []);
          await db.deal.update({ where: { id: existing.id }, data: { pendingUpdate: JSON.stringify(changes), flags: JSON.stringify([...new Set([...existingFlags, "pending-update"])]), rawData: JSON.stringify(p.raw) } });
          stats.proposed++;
        } else {
          const blocked = isLive && hasBlocking(flags);
          if (blocked) {
            await db.deal.update({ where: { id: existing.id }, data: { pendingUpdate: JSON.stringify(changes), flags: JSON.stringify([...flags, "pending-update"]) } });
            stats.proposed++;
          } else {
            await db.deal.update({ where: { id: existing.id }, data: { ...incoming, flags: JSON.stringify(flags), rawData: JSON.stringify(p.raw), pendingUpdate: null, ...(isLive && existing.code !== incoming.code ? { verificationStatus: "UNVERIFIED", verifiedAt: null } : {}) } });
            stats.updated++;
          }
        }
        await logActivity("SYSTEM", "deal.import.update", `${integ.name} ${isLive && !integ.autoUpdateApproved ? "proposed changes to" : "updated"} "${existing.title}"`, { entityType: "Deal", entityId: existing.id, details: changes });
        continue;
      }

      const dupe = await db.deal.findUnique({ where: { fingerprint: fp }, select: { id: true, title: true } });
      if (dupe) { stats.duplicates++; log(`Duplicate skipped: "${p.title}" matches existing deal ${dupe.id}`); continue; }

      const cat = await categorize({ title: p.title, description: p.description, categoryHint: p.categoryHint, retailerPrimaryCategoryId: retailer.categories.find((c) => c.isPrimary)?.categoryId ?? retailer.categories[0]?.categoryId });
      const autoPublish = integ.publishMode === "AUTO_PUBLISH" && integ.isTrusted && retailer.isActive && !hasBlocking(flags);
      const status = autoPublish ? "PUBLISHED" : "PENDING_REVIEW";
      const deal = await db.deal.create({
        data: {
          ...incoming,
          slug: await uniqueSlug(`${retailer.name} ${p.title}`, "deal"),
          retailerId: retailer.id, categoryId: cat?.categoryId ?? null, affiliateProgramId: program.id, integrationId: integ.id,
          externalId: p.externalId, source: "IMPORT", sourceDetail: opts.sourceDetail ?? integ.name, fingerprint: fp, rawData: JSON.stringify(p.raw),
          isExclusive: p.isExclusive, flags: JSON.stringify(flags), status, isDemo: isDemoFeed,
          verificationStatus: "UNVERIFIED", // imports are never marked verified
          score: computeScore({ ...incoming, verificationStatus: "UNVERIFIED", isExclusive: p.isExclusive, clickCount: 0, copyCount: 0, workedYes: 0, workedNo: 0, expiredReports: 0, createdAt: now, endsAt: p.endsAt }),
        },
      });
      stats.created++;
      if (autoPublish) stats.autoPublished++; else stats.queuedForReview++;
      await logActivity("SYSTEM", "deal.import.create", `${integ.name} imported "${deal.title}" (${status === "PUBLISHED" ? "auto-published" : "queued for review"})`, { entityType: "Deal", entityId: deal.id, details: { flags } });
    } catch (e) {
      stats.errors++;
      log(`Error on record ${raw.externalId}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await db.integration.update({ where: { id: integ.id }, data: { lastImportAt: new Date() } });
  if (stats.queuedForReview + stats.proposed > 0) {
    await raiseAlert({ severity: "INFO", type: "DATA_QUALITY", message: `${stats.queuedForReview} new and ${stats.proposed} updated deal(s) from ${integ.name} are waiting for review.`, dedupeKey: `review-queue:${integ.key}` });
  }
  return stats;
}
