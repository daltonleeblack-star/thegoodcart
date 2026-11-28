import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { activeDealWhere, classificationWhere, dealCardInclude, type DealCardData } from "./deals";
import { parseJson } from "./json";
import { getSetting } from "./settings";

export const SECTION_DEFAULTS = [
  { key: "DEAL_OF_THE_DAY", title: "Deal of the Day", subtitle: "One standout offer, picked fresh each day.", limit: 1 },
  { key: "BEST_DEALS", title: "Today's Best Deals", subtitle: "The strongest savings across the site right now, ranked by real value and what shoppers use.", limit: 8 },
  { key: "TRENDING_CODES", title: "Trending Promo Codes", subtitle: "The codes shoppers are copying most this week.", limit: 8 },
  { key: "POPULAR_RETAILERS", title: "Popular Retailers", subtitle: "Stores our shoppers return to.", limit: 12 },
  { key: "CATEGORIES", title: "Shop by Category", subtitle: "From everyday essentials to the occasional splurge.", limit: 18 },
  { key: "EXCLUSIVE", title: "Exclusive Offers", subtitle: "Savings arranged for Good Cart shoppers.", limit: 4 },
  { key: "NEW_DEALS", title: "New Deals Just Added", subtitle: "Fresh offers from the last few days.", limit: 8 },
  { key: "ENDING_SOON", title: "Deals Ending Soon", subtitle: "Last call. These wrap up within 72 hours.", limit: 4 },
  { key: "UNDER_25", title: "Best Deals Under $25", subtitle: "Small prices, good finds.", limit: 4 },
  { key: "EDITORS_PICKS", title: "Editor's Picks", subtitle: "Offers our editors would happily use themselves.", limit: 4 },
  { key: "SEASONAL", title: "Seasonal Shopping", subtitle: "What's worth shopping for this time of year.", limit: 4 },
  { key: "INSPIRATION", title: "Shopping Inspiration", subtitle: "Guides and ideas to help you shop with intention.", limit: 3 },
  { key: "NEWSLETTER", title: "The Weekly Cart", subtitle: null, limit: 0 },
] as const;
export type SectionKey = (typeof SECTION_DEFAULTS)[number]["key"];

async function dealsFor(where: Prisma.DealWhereInput, orderBy: Prisma.DealOrderByWithRelationInput[], limit: number, pinned: string[], excludeIds: Set<string>) {
  const maxSponsored = Number(await getSetting("sponsored.maxPerSection"));
  const pinnedDeals = pinned.length ? await db.deal.findMany({ where: { AND: [activeDealWhere(), { id: { in: pinned } }] }, include: dealCardInclude }) : [];
  const ordered = pinned.map((id) => pinnedDeals.find((d) => d.id === id)).filter(Boolean) as DealCardData[];
  const rest = await db.deal.findMany({ where: { AND: [activeDealWhere(), where, { id: { notIn: [...pinned, ...excludeIds] } }] }, include: dealCardInclude, orderBy, take: limit * 3 });
  const out: DealCardData[] = [...ordered];
  let sponsored = out.filter((d) => d.isSponsored).length;
  for (const d of rest) {
    if (out.length >= limit) break;
    if (d.isSponsored) { if (sponsored >= maxSponsored) continue; sponsored++; }
    out.push(d);
  }
  return out.slice(0, limit);
}

export async function loadHomepage() {
  const rows = await db.homepageSection.findMany({ orderBy: { sortOrder: "asc" } });
  const sections = rows.length ? rows : SECTION_DEFAULTS.map((s, i) => ({ ...s, id: s.key, isEnabled: true, sortOrder: i, pinnedIds: "[]", config: "{}", updatedAt: new Date() }));
  const now = new Date();
  const shown = new Set<string>(); // avoid repeating the same deal in several sections
  const data: Record<string, unknown> = {};

  for (const s of sections.filter((x) => x.isEnabled)) {
    const pinned = parseJson<string[]>(s.pinnedIds, []);
    let result: unknown = null;
    switch (s.key as SectionKey) {
      case "DEAL_OF_THE_DAY": {
        const d = await dealsFor({ OR: [{ discountPercent: { gte: 15 } }, { discountAmount: { gte: 10 } }, { isExclusive: true }] }, [{ isFeatured: "desc" }, { score: "desc" }], 1, pinned, shown);
        result = d[0] ?? (await dealsFor({}, [{ score: "desc" }], 1, [], shown))[0] ?? null;
        if (result) shown.add((result as DealCardData).id);
        break;
      }
      case "BEST_DEALS": result = await dealsFor({}, [{ isFeatured: "desc" }, { score: "desc" }], s.limit, pinned, shown); break;
      case "TRENDING_CODES": result = await dealsFor({ code: { not: null } }, [{ copyCount: "desc" }, { clickCount: "desc" }, { score: "desc" }], s.limit, pinned, shown); break;
      case "EXCLUSIVE": result = await dealsFor(classificationWhere("exclusive"), [{ score: "desc" }], s.limit, pinned, shown); break;
      case "NEW_DEALS": result = await dealsFor(classificationWhere("new", now), [{ createdAt: "desc" }], s.limit, pinned, shown); break;
      case "ENDING_SOON": result = await dealsFor(classificationWhere("ending-soon", now), [{ endsAt: "asc" }], s.limit, pinned, shown); break;
      case "UNDER_25": result = await dealsFor(classificationWhere("under-25"), [{ score: "desc" }], s.limit, pinned, shown); break;
      case "EDITORS_PICKS": result = await dealsFor({ isEditorsPick: true }, [{ score: "desc" }], s.limit, pinned, shown); break;
      case "POPULAR_RETAILERS": {
        const rs = await db.retailer.findMany({
          where: { isActive: true, deals: { some: activeDealWhere(now) } },
          orderBy: [{ isFeatured: "desc" }, { popularity: "desc" }, { name: "asc" }], take: s.limit,
          include: { _count: { select: { deals: { where: activeDealWhere(now) } } } },
        });
        result = rs;
        break;
      }
      case "CATEGORIES": {
        result = await db.category.findMany({
          where: { isActive: true, parentId: null }, orderBy: { sortOrder: "asc" }, take: s.limit,
          include: { _count: { select: { deals: { where: activeDealWhere(now) } } } },
        });
        break;
      }
      case "SEASONAL": {
        const events = await db.seasonalEvent.findMany({ where: { isActive: true, OR: [{ endsAt: null }, { endsAt: { gte: now } }] }, orderBy: { startsAt: "asc" }, take: 3 });
        const deals = events.length ? await dealsFor({ seasonalTag: { in: events.map((e) => e.slug) } }, [{ score: "desc" }], s.limit, pinned, shown) : [];
        result = { events, deals };
        break;
      }
      case "INSPIRATION": {
        result = await db.article.findMany({ where: { status: "PUBLISHED", noindex: false }, orderBy: { publishedAt: "desc" }, take: s.limit });
        break;
      }
      case "NEWSLETTER": result = true; break;
    }
    if (Array.isArray(result)) for (const r of result) if (r && typeof r === "object" && "retailerId" in r) shown.add((r as DealCardData).id);
    if (result && typeof result === "object" && "deals" in result) for (const d of (result as { deals: DealCardData[] }).deals) shown.add(d.id);
    data[s.key] = result;
  }
  return { sections: sections.filter((x) => x.isEnabled), data };
}
