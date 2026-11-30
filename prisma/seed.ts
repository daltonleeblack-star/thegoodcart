// Seeds launch reference data (categories, seasonal events, homepage sections, integrations, jobs)
// plus clearly labeled DEMO retailers and deals. Run: npm run db:seed. Safe to re-run.
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { computeScore } from "@/lib/deals";
import { fingerprint } from "@/lib/automation/normalize";
import { checkQuality } from "@/lib/automation/quality";
import { CONNECTORS } from "@/lib/affiliate/registry";
import { SECTION_DEFAULTS } from "@/lib/homepage";
import { syncJobRegistry } from "@/lib/automation/engine";
import { slugify } from "@/lib/utils";
import { ARTICLES, AI_DRAFT, CATEGORIES, DEMO_DEALS, RETAILERS, SEASONAL, VISUALS } from "./seed-data";

const day = 86_400_000;

async function main() {
  const now = new Date();
  const site = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

  // Owner account
  const email = (process.env.ADMIN_EMAIL || "admin@thegoodcart.local").toLowerCase();
  if (!(await db.user.findUnique({ where: { email } }))) {
    const fromEnv = Boolean(process.env.ADMIN_PASSWORD);
    const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString("base64url");
    await db.user.create({ data: { email, name: "Owner", role: "OWNER", passwordHash: await bcrypt.hash(password, 12) } });
    // Never echo a password that came from the environment: build logs are shared and kept.
    console.log(fromEnv ? `Owner account created: ${email} (password from ADMIN_PASSWORD)` : `Owner account: ${email} / ${password}`);
  }

  // Categories
  for (const [i, c] of CATEGORIES.entries()) {
    const parent = await db.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: { slug: c.slug, name: c.name, shortName: c.shortName, intro: c.intro, description: c.description, icon: c.icon, color: c.color, keywords: c.keywords, interestTag: c.interest, seasonalNote: c.seasonal, sortOrder: i, isFeatured: i < 6, seoDescription: `${c.intro} Current promo codes, sales and offers, updated daily.`.slice(0, 160) },
    });
    for (const [j, [slug, name, kw]] of c.children.entries()) {
      await db.category.upsert({ where: { slug }, update: {}, create: { slug, name, parentId: parent.id, keywords: kw, icon: c.icon, color: c.color, interestTag: c.interest, sortOrder: j, intro: `${name} deals and promo codes, from our ${c.name} edit.` } });
    }
  }
  const cats = Object.fromEntries((await db.category.findMany()).map((c) => [c.slug, c]));

  for (const s of SEASONAL) {
    await db.seasonalEvent.upsert({ where: { slug: s.slug }, update: {}, create: { slug: s.slug, name: s.name, intro: s.intro, startsAt: new Date(`${s.start}T00:00:00Z`), endsAt: new Date(`${s.end}T23:59:59Z`) } });
  }

  for (const [i, s] of SECTION_DEFAULTS.entries()) {
    await db.homepageSection.upsert({ where: { key: s.key }, update: {}, create: { key: s.key, title: s.title, subtitle: s.subtitle, limit: s.limit, sortOrder: i } });
  }

  // Integrations: every connector starts NOT_CONFIGURED. Nothing claims to work until tested.
  for (const c of Object.values(CONNECTORS)) {
    const settings = c.key === "direct" ? { feedUrl: `${site}/demo/feed.json`, format: "json", demo: "true" } : {};
    await db.integration.upsert({ where: { key: c.key }, update: { name: c.name }, create: { key: c.key, kind: "AFFILIATE", name: c.name, settings: JSON.stringify(settings) } });
  }
  await db.integration.upsert({ where: { key: "mailerlite" }, update: {}, create: { key: "mailerlite", kind: "EMAIL", name: "MailerLite", settings: JSON.stringify({ fromName: "The Good Cart" }) } });
  // The Constant Contact row from earlier builds was never connected; remove it only if it holds no credentials.
  await db.integration.deleteMany({ where: { key: "constant_contact", encryptedCredentials: null } });

  await syncJobRegistry();

  // Demo retailers and deals. Set SEED_DEMO="false" (production) to skip them entirely.
  const seedDemo = process.env.SEED_DEMO !== "false";
  for (const [name, slug, primary, others, url, description, featured] of seedDemo ? RETAILERS : []) {
    const r = await db.retailer.upsert({ where: { slug }, update: {}, create: { name, slug, websiteUrl: url, description, isFeatured: featured, isDemo: true, termsSummary: "Store policies vary. Check the retailer's site for current shipping and return terms." } });
    for (const [k, cs] of [primary, ...others].entries()) {
      if (cats[cs]) await db.retailerCategory.upsert({ where: { retailerId_categoryId: { retailerId: r.id, categoryId: cats[cs].id } }, update: {}, create: { retailerId: r.id, categoryId: cats[cs].id, isPrimary: k === 0 } });
    }
  }
  const retailers = Object.fromEntries((await db.retailer.findMany({ include: { categories: true } })).map((r) => [r.slug, r]));

  // Demo deals
  let created = 0;
  for (const [i, [rs, title, type, pct, amt, code, ends, f]] of (seedDemo ? DEMO_DEALS : []).entries()) {
    const r = retailers[rs];
    if (!r) continue;
    const endsAt = ends === null ? null : new Date(now.getTime() + ends * day - (i % 5) * 3_600_000);
    const createdAt = new Date(now.getTime() - (f.createdDaysAgo ?? 3 + (i % 9)) * day);
    const fullCode = code ? `DEMO-${code}` : null;
    const fp = fingerprint(r.id, { code: fullCode, title, endsAt });
    const demoSlug = `${slugify(`${r.name} ${title}`)}-demo`;
    // Demo end dates are relative to "now", so the fingerprint changes between runs; the slug keeps re-seeding idempotent.
    if (await db.deal.findFirst({ where: { OR: [{ fingerprint: fp }, { slug: demoSlug }] } })) continue;
    const primaryCat = r.categories.find((c) => c.isPrimary)?.categoryId ?? null;
    const flags = checkQuality({ title, code: fullCode, discountPercent: pct, discountAmount: amt, startsAt: null, endsAt, trackingUrl: null, originalUrl: r.websiteUrl });
    const base = { discountPercent: pct, discountAmount: amt, freeShipping: !!f.free || type === "FREE_SHIPPING", verificationStatus: "UNVERIFIED", isExclusive: !!f.excl, clickCount: 0, copyCount: 0, workedYes: 0, workedNo: 0, expiredReports: 0, createdAt, endsAt };
    await db.deal.create({
      data: {
        slug: demoSlug, retailerId: r.id, categoryId: primaryCat, title,
        description: `Demo offer for previewing The Good Cart. ${f.text ?? ""}`.trim(), offerType: type, code: fullCode, isAutomatic: type === "AUTOMATIC",
        freeShipping: base.freeShipping, discountPercent: pct, discountAmount: amt, discountText: f.text ?? null, terms: f.terms ?? "Demo data. Not a real offer.",
        endsAt, status: "PUBLISHED", verificationStatus: "UNVERIFIED", originalUrl: r.websiteUrl, source: "DEMO", sourceDetail: "Seed demo data",
        fingerprint: fp, flags: JSON.stringify(flags), isFeatured: !!f.feat, isExclusive: !!f.excl, isEditorsPick: !!f.pick, isClearance: !!f.clear,
        isSponsored: !!f.sponsored, sponsorLabel: f.sponsored ? "Sponsored" : null, seasonalTag: f.season ?? null,
        productName: f.product ?? null, productSalePrice: f.under25 ?? null, isDemo: true, createdAt, score: computeScore(base, now),
      },
    });
    created++;
  }

  // Editorial content (real guidance, no fabricated offers) + one AI draft awaiting review
  for (const [i, a] of ARTICLES.entries()) {
    await db.article.upsert({
      where: { slug: a.slug }, update: {},
      create: { slug: a.slug, title: a.title, excerpt: a.excerpt, body: a.body, type: a.type, status: "PUBLISHED", categoryId: a.category ? cats[a.category]?.id : null, seasonalTag: "seasonal" in a ? (a.seasonal as string) : null, publishedAt: new Date(now.getTime() - (i + 1) * 3 * day), reviewedAt: now, seoDescription: a.excerpt },
    });
  }
  if (seedDemo) await db.article.upsert({ where: { slug: AI_DRAFT.slug }, update: {}, create: { ...AI_DRAFT, category: undefined, categoryId: cats[AI_DRAFT.category]?.id, status: "IN_REVIEW", aiGenerated: true, isDemo: true } });
  const homeGuide = await db.article.findUnique({ where: { slug: "best-home-decor-deals-guide" } });
  if (homeGuide) for (const s of ["wayfair", "pottery-barn", "crate-and-barrel"]) if (retailers[s]) await db.articleRetailer.upsert({ where: { articleId_retailerId: { articleId: homeGuide.id, retailerId: retailers[s].id } }, update: {}, create: { articleId: homeGuide.id, retailerId: retailers[s].id } });

  // Site photography: fill empty image slots only
  for (const [slug, [url, alt]] of Object.entries(VISUALS.categories)) await db.category.updateMany({ where: { slug, bannerUrl: null }, data: { bannerUrl: url, bannerAlt: alt } });
  for (const [slug, [url, alt]] of Object.entries(VISUALS.seasonal)) await db.seasonalEvent.updateMany({ where: { slug, bannerUrl: null }, data: { bannerUrl: url, bannerAlt: alt } });
  for (const [slug, [url, alt]] of Object.entries(VISUALS.articles)) await db.article.updateMany({ where: { slug, heroImageUrl: null }, data: { heroImageUrl: url, heroImageAlt: alt } });

  await db.setting.upsert({ where: { key: "newsletter.allowScheduling" }, update: {}, create: { key: "newsletter.allowScheduling", value: "false" } });
  console.log(`Seeded ${Object.keys(cats).length} categories, ${Object.keys(retailers).length} demo retailers, ${created} new demo deals.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
