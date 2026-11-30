import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { activeDealWhere, dealCardInclude } from "./deals";

const STOP = new Set(["the", "a", "an", "and", "or", "for", "of", "at", "on", "in", "to", "deals", "deal", "code", "codes", "promo", "coupon", "coupons", "discount", "off"]);

export function tokenize(q: string) {
  return q.toLowerCase().replace(/[^a-z0-9%$& -]/g, " ").split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t)).slice(0, 6);
}

/** Works on SQLite and Postgres. For large catalogs swap in Postgres full-text or Meilisearch behind this function. */
export async function search(q: string) {
  const terms = tokenize(q);
  const raw = q.trim();
  if (!raw) return { retailers: [], categories: [], deals: [], articles: [], terms };
  const any = terms.length ? terms : [raw.toLowerCase()];
  const dealOr: Prisma.DealWhereInput[] = any.flatMap((t) => [{ title: { contains: t, mode: "insensitive" } }, { description: { contains: t, mode: "insensitive" } }, { code: { contains: t, mode: "insensitive" } }, { retailer: { name: { contains: t, mode: "insensitive" } } }, { category: { name: { contains: t, mode: "insensitive" } } }, { productName: { contains: t, mode: "insensitive" } }]);
  const [retailers, categories, dealsRaw, articles] = await Promise.all([
    db.retailer.findMany({ where: { isActive: true, OR: any.map((t) => ({ name: { contains: t, mode: "insensitive" } })) }, take: 8, include: { _count: { select: { deals: { where: activeDealWhere() } } } } }),
    db.category.findMany({ where: { isActive: true, OR: any.flatMap((t) => [{ name: { contains: t, mode: "insensitive" } }, { keywords: { contains: t, mode: "insensitive" } }]) }, take: 6, include: { _count: { select: { deals: { where: activeDealWhere() } } } } }),
    db.deal.findMany({ where: { AND: [activeDealWhere(), { OR: dealOr }] }, include: dealCardInclude, take: 120 }),
    db.article.findMany({ where: { status: "PUBLISHED", OR: any.flatMap((t) => [{ title: { contains: t, mode: "insensitive" } }, { excerpt: { contains: t, mode: "insensitive" } }]) }, take: 3 }),
  ]);
  const scored = dealsRaw.map((d) => {
    const hay = `${d.title} ${d.description ?? ""} ${d.retailer.name} ${d.category?.name ?? ""} ${d.productName ?? ""}`.toLowerCase();
    const hits = any.filter((t) => hay.includes(t)).length;
    const retailerHit = any.some((t) => d.retailer.name.toLowerCase().includes(t)) ? 3 : 0;
    return { d, rank: hits * 5 + retailerHit + d.score / 10 };
  }).sort((a, b) => b.rank - a.rank);
  return { retailers, categories, deals: scored.slice(0, 36).map((x) => x.d), articles, terms };
}
