import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { activeDealWhere } from "@/lib/deals";
import { DEAL_CLASSIFICATIONS } from "@/lib/constants";
import { siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Only pages with real content are listed: retailers with live offers or a written profile, not every imported deal. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [cats, retailers, articles, events, deals] = await Promise.all([
    db.category.findMany({ where: { isActive: true }, include: { parent: true } }),
    db.retailer.findMany({ where: { isActive: true, OR: [{ deals: { some: activeDealWhere(now) } }, { description: { not: null } }] }, select: { slug: true, updatedAt: true } }),
    db.article.findMany({ where: { status: "PUBLISHED", noindex: false }, select: { slug: true, updatedAt: true } }),
    db.seasonalEvent.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    db.deal.findMany({ where: { AND: [activeDealWhere(now), { isDemo: false }, { OR: [{ verificationStatus: "VERIFIED" }, { isExclusive: true }, { description: { not: null } }] }] }, select: { slug: true, updatedAt: true }, take: 2000 }),
  ]);
  const staticPaths = ["/", "/deals", "/categories", "/retailers", "/trending", "/guides", "/seasonal", "/newsletter", "/free/last-minute-gifts", "/gift-ideas", "/about", "/affiliate-disclosure", "/privacy", "/terms", "/cookies", "/contact", "/submit-a-deal"];
  return [
    ...staticPaths.map((p) => ({ url: siteUrl(p), changeFrequency: "daily" as const, priority: p === "/" ? 1 : 0.7 })),
    ...Object.keys(DEAL_CLASSIFICATIONS).map((k) => ({ url: siteUrl(`/deals/${k}`), changeFrequency: "daily" as const, priority: 0.6 })),
    ...cats.map((c) => ({ url: siteUrl(c.parent ? `/categories/${c.parent.slug}/${c.slug}` : `/categories/${c.slug}`), lastModified: c.updatedAt, changeFrequency: "daily" as const, priority: 0.8 })),
    ...retailers.map((r) => ({ url: siteUrl(`/retailers/${r.slug}`), lastModified: r.updatedAt, changeFrequency: "daily" as const, priority: 0.8 })),
    ...articles.map((a) => ({ url: siteUrl(`/guides/${a.slug}`), lastModified: a.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...events.map((e) => ({ url: siteUrl(`/seasonal/${e.slug}`), lastModified: e.updatedAt, changeFrequency: "daily" as const, priority: 0.6 })),
    ...deals.map((d) => ({ url: siteUrl(`/deal/${d.slug}`), lastModified: d.updatedAt, changeFrequency: "daily" as const, priority: 0.5 })),
  ];
}
