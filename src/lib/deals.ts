import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { ENDING_SOON_HOURS, NEW_DEAL_DAYS, type Classification } from "./constants";

/**
 * The single definition of a publicly visible deal.
 * Every public query uses it, so an expired deal can never show as active,
 * even if the expiry job hasn't run yet.
 */
export function activeDealWhere(now = new Date()): Prisma.DealWhereInput {
  return {
    status: "PUBLISHED",
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    ],
    retailer: { isActive: true },
  };
}

export const dealCardInclude = {
  retailer: { select: { id: true, slug: true, name: true, logoUrl: true, brandColor: true } },
  category: { select: { slug: true, name: true } },
} satisfies Prisma.DealInclude;

export type DealCardData = Prisma.DealGetPayload<{ include: typeof dealCardInclude }>;

export function classificationWhere(c: Classification, now = new Date()): Prisma.DealWhereInput {
  switch (c) {
    case "verified": return { verificationStatus: "VERIFIED" };
    case "exclusive": return { isExclusive: true };
    case "popular": return { clickCount: { gt: 0 } };
    case "new": return { createdAt: { gte: new Date(now.getTime() - NEW_DEAL_DAYS * 86_400_000) } };
    case "ending-soon": return { endsAt: { gt: now, lte: new Date(now.getTime() + ENDING_SOON_HOURS * 3_600_000) } };
    case "free-shipping": return { OR: [{ freeShipping: true }, { offerType: "FREE_SHIPPING" }] };
    case "automatic": return { OR: [{ isAutomatic: true }, { offerType: "AUTOMATIC" }] };
    case "codes": return { code: { not: null }, offerType: "CODE" };
    case "clearance": return { OR: [{ isClearance: true }, { offerType: "CLEARANCE" }] };
    case "seasonal": return { seasonalTag: { not: null } };
    case "under-25": return { OR: [{ productSalePrice: { lte: 25, gt: 0 } }, { productPrice: { lte: 25, gt: 0 }, productSalePrice: null }] };
  }
}

export function classificationOrder(c?: Classification): Prisma.DealOrderByWithRelationInput[] {
  if (c === "ending-soon") return [{ endsAt: "asc" }];
  if (c === "new") return [{ createdAt: "desc" }];
  if (c === "popular") return [{ clickCount: "desc" }];
  return [{ isFeatured: "desc" }, { score: "desc" }, { createdAt: "desc" }];
}

export async function getDeals(opts: { where?: Prisma.DealWhereInput; take?: number; skip?: number; orderBy?: Prisma.DealOrderByWithRelationInput[] } = {}) {
  return db.deal.findMany({
    where: { AND: [activeDealWhere(), opts.where ?? {}] },
    include: dealCardInclude,
    orderBy: opts.orderBy ?? classificationOrder(),
    take: opts.take ?? 24,
    skip: opts.skip,
  });
}

/**
 * Relevance score. Inputs: real savings, shopper engagement, feedback, freshness, verification.
 * Commission rates are deliberately NOT an input: what pays us most must not decide what shoppers see.
 */
export function computeScore(d: {
  discountPercent: number | null; discountAmount: number | null; freeShipping: boolean; verificationStatus: string;
  isExclusive: boolean; clickCount: number; copyCount: number; workedYes: number; workedNo: number; expiredReports: number;
  createdAt: Date; endsAt: Date | null;
}, now = new Date()) {
  const savings = Math.min(40, (d.discountPercent ?? 0) * 0.6) + Math.min(20, (d.discountAmount ?? 0) / 5) + (d.freeShipping ? 4 : 0);
  const engagement = Math.log10(1 + d.clickCount + d.copyCount) * 8;
  const votes = d.workedYes + d.workedNo;
  const feedback = votes ? ((d.workedYes - d.workedNo) / votes) * 10 * Math.min(1, votes / 5) : 0;
  const ageDays = (now.getTime() - d.createdAt.getTime()) / 86_400_000;
  const freshness = Math.max(0, 10 - ageDays);
  const verified = d.verificationStatus === "VERIFIED" ? 8 : d.verificationStatus === "FAILED" ? -25 : 0;
  const exclusive = d.isExclusive ? 5 : 0;
  const reports = -Math.min(30, d.expiredReports * 6);
  return Math.round((savings + engagement + feedback + freshness + verified + exclusive + reports) * 100) / 100;
}

export function savingsLabel(d: { discountText: string | null; discountPercent: number | null; discountAmount: number | null; freeShipping: boolean; offerType: string }) {
  if (d.discountText) return d.discountText;
  if (d.discountPercent) return `${Math.round(d.discountPercent)}% off`;
  if (d.discountAmount) return `$${d.discountAmount % 1 === 0 ? d.discountAmount : d.discountAmount.toFixed(2)} off`;
  if (d.freeShipping || d.offerType === "FREE_SHIPPING") return "Free shipping";
  if (d.offerType === "BOGO") return "BOGO";
  if (d.offerType === "GIFT") return "Free gift";
  return "Sale";
}

export type Badge = { key: string; label: string; tone: "brass" | "forest" | "paper" | "alert" };

export function dealBadges(d: Pick<DealCardData, "isSponsored" | "sponsorLabel" | "verificationStatus" | "isExclusive" | "endsAt" | "createdAt" | "isAutomatic" | "offerType" | "isDemo">, now = new Date()) {
  const badges: Badge[] = [];
  if (d.isSponsored) badges.push({ key: "sponsored", label: d.sponsorLabel || "Sponsored", tone: "paper" });
  if (d.verificationStatus === "VERIFIED") badges.push({ key: "verified", label: "Verified", tone: "forest" });
  if (d.isExclusive) badges.push({ key: "exclusive", label: "Exclusive", tone: "brass" });
  if (d.endsAt && d.endsAt.getTime() - now.getTime() < ENDING_SOON_HOURS * 3_600_000) badges.push({ key: "ending", label: "Ending soon", tone: "alert" });
  else if (now.getTime() - d.createdAt.getTime() < NEW_DEAL_DAYS * 86_400_000) badges.push({ key: "new", label: "New", tone: "paper" });
  if (d.isAutomatic || d.offerType === "AUTOMATIC") badges.push({ key: "auto", label: "No code needed", tone: "paper" });
  if (d.isDemo) badges.push({ key: "demo", label: "Demo data", tone: "alert" });
  return badges;
}
