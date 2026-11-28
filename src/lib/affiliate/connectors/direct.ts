import { fetchWithRetry } from "@/lib/http";
import { num, parseCsv, parseDate } from "../parse";
import type { Connector, NormalizedPromotion } from "../types";

// Direct retailer programs and any JSON/CSV promotion feed (including in-house programs,
// smaller networks, and the bundled demo feed). Columns are matched case-insensitively.
const pick = (r: Record<string, unknown>, ...keys: string[]) => {
  const lower = Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase().replace(/[\s_-]/g, ""), v]));
  for (const k of keys) { const v = lower[k.toLowerCase().replace(/[\s_-]/g, "")]; if (v !== undefined && v !== null && v !== "") return String(v); }
  return null;
};

export function mapFeedRecord(r: Record<string, unknown>, i: number): NormalizedPromotion | null {
  const advertiserName = pick(r, "retailer", "advertiser", "merchant", "advertiserName", "store");
  const title = pick(r, "title", "name", "offer", "headline");
  if (!advertiserName || !title) return null;
  const free = pick(r, "freeShipping", "free_shipping");
  const excl = pick(r, "exclusive", "isExclusive");
  return {
    externalId: pick(r, "id", "externalId", "dealId", "offerId") ?? `${advertiserName}-${title}-${i}`,
    advertiserId: pick(r, "advertiserId", "retailerId", "merchantId") ?? advertiserName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    advertiserName,
    advertiserUrl: pick(r, "retailerUrl", "advertiserUrl", "website"),
    title,
    description: pick(r, "description", "details"),
    code: pick(r, "code", "couponCode", "promoCode", "voucher"),
    offerTypeHint: pick(r, "type", "offerType", "promotionType"),
    discountPercent: num(pick(r, "discountPercent", "percentOff", "percent")),
    discountAmount: num(pick(r, "discountAmount", "amountOff", "dollarsOff")),
    freeShipping: free ? /^(true|1|yes|y)$/i.test(free) : undefined,
    isExclusive: excl ? /^(true|1|yes|y)$/i.test(excl) : undefined,
    startsAt: parseDate(pick(r, "startsAt", "startDate", "start")),
    endsAt: parseDate(pick(r, "endsAt", "endDate", "expires", "expiration", "end")),
    terms: pick(r, "terms", "restrictions", "conditions"),
    trackingUrl: pick(r, "trackingUrl", "affiliateUrl", "clickUrl"),
    landingUrl: pick(r, "url", "landingUrl", "destination", "originalUrl"),
    categoryHint: pick(r, "category", "categories"),
    raw: r,
  };
}

export function parseFeed(text: string, format?: string): NormalizedPromotion[] {
  const fmt = format || (text.trim().startsWith("[") || text.trim().startsWith("{") ? "json" : "csv");
  let rows: Record<string, unknown>[];
  if (fmt === "json") {
    const json = JSON.parse(text);
    rows = Array.isArray(json) ? json : json.deals ?? json.promotions ?? json.offers ?? json.data ?? [];
  } else rows = parseCsv(text);
  return rows.map(mapFeedRecord).filter((x): x is NormalizedPromotion => !!x);
}

export const direct: Connector = {
  key: "direct",
  name: "Direct programs & feeds",
  website: "",
  docsUrl: "/docs/INTEGRATIONS.md",
  summary: "Any retailer or partner feed in JSON or CSV, fetched on a schedule. Also used for one-off CSV uploads.",
  credentialFields: [{ name: "apiKey", label: "Feed API key (optional)", secret: true, help: "Sent as the header you name in settings." }],
  settingFields: [
    { name: "feedUrl", label: "Feed URL", placeholder: "https://partner.example.com/offers.json" },
    { name: "format", label: "Format", placeholder: "json or csv (auto-detected if blank)" },
    { name: "apiKeyHeader", label: "API key header", placeholder: "X-API-Key" },
  ],
  capabilities: { promotions: true, advertisers: false, commissions: false, deepLinks: false },
  setupNotes: ["Columns: retailer, title, code, description, type, discountPercent, discountAmount, freeShipping, startsAt, endsAt, terms, trackingUrl, url, category.", "Tracking URLs from the feed are used exactly as given."],
  async testConnection(ctx) {
    if (!ctx.settings.feedUrl) return { ok: false, message: "Add a feed URL in settings." };
    const headers: Record<string, string> = {};
    if (ctx.credentials.apiKey) headers[ctx.settings.apiKeyHeader || "X-API-Key"] = ctx.credentials.apiKey;
    const res = await fetchWithRetry(ctx.settings.feedUrl, { headers }, { retries: 1, label: "Feed test" });
    const items = parseFeed(await res.text(), ctx.settings.format);
    return { ok: items.length > 0, message: items.length ? `Feed reachable. ${items.length} usable record(s).` : "Feed reachable but no usable records (need retailer + title)." };
  },
  async fetchPromotions(ctx) {
    if (!ctx.settings.feedUrl) throw new Error("No feed URL configured.");
    const headers: Record<string, string> = {};
    if (ctx.credentials.apiKey) headers[ctx.settings.apiKeyHeader || "X-API-Key"] = ctx.credentials.apiKey;
    const res = await fetchWithRetry(ctx.settings.feedUrl, { headers }, { label: "Feed" });
    const items = parseFeed(await res.text(), ctx.settings.format);
    ctx.log(`Feed: ${items.length} records`);
    return items;
  },
};
