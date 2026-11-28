import { createHash } from "node:crypto";
import { fetchWithRetry } from "@/lib/http";
import { parseCsv, parseDate } from "../parse";
import { requireCreds, type Connector, type ConnectorContext } from "../types";

// ShareASale Affiliate API (signed requests). Note: ShareASale has been migrating programs to Awin;
// programs that moved should be connected through the Awin connector instead.
const VERSION = "2.3";

async function call(ctx: ConnectorContext, action: string, params: Record<string, string> = {}) {
  const date = new Date().toUTCString();
  const sig = createHash("sha256").update(`${ctx.credentials.apiToken}:${date}:${action}:${ctx.credentials.apiSecret}`).digest("hex").toUpperCase();
  const qs = new URLSearchParams({ affiliateId: ctx.credentials.affiliateId, token: ctx.credentials.apiToken, version: VERSION, action, ...params });
  const res = await fetchWithRetry(`https://api.shareasale.com/w.cfm?${qs}`, { headers: { "x-ShareASale-Date": date, "x-ShareASale-Authentication": sig } }, { label: `ShareASale ${action}` });
  const text = await res.text();
  if (/^Error Code/i.test(text.trim())) throw new Error(`ShareASale: ${text.trim().slice(0, 200)}`);
  return text;
}

export const shareasale: Connector = {
  key: "shareasale",
  name: "ShareASale",
  website: "https://www.shareasale.com",
  docsUrl: "https://account.shareasale.com/a-apiManager.cfm",
  summary: "Coupons & deals via the signed Affiliate API (couponDeals).",
  credentialFields: [
    { name: "affiliateId", label: "Affiliate ID", required: true },
    { name: "apiToken", label: "API Token", required: true, secret: true },
    { name: "apiSecret", label: "API Secret", required: true, secret: true },
  ],
  capabilities: { promotions: true, advertisers: false, commissions: false, deepLinks: true },
  setupNotes: ["Whitelist the server's IP address in ShareASale's API Manager.", "Programs migrated to Awin should use the Awin connector."],
  async testConnection(ctx) {
    requireCreds(ctx, ["affiliateId", "apiToken", "apiSecret"]);
    await call(ctx, "apitokencount");
    return { ok: true, message: "Connected. API token accepted." };
  },
  async fetchPromotions(ctx) {
    requireCreds(ctx, ["affiliateId", "apiToken", "apiSecret"]);
    const text = await call(ctx, "couponDeals", { current: "1" });
    const rows = parseCsv(text, "|");
    ctx.log(`ShareASale: ${rows.length} coupon deals`);
    return rows.map((r) => ({
      externalId: r.dealId || r.DealID,
      advertiserId: r.merchantId || r.MerchantID,
      advertiserName: r.merchant || r.Merchant,
      title: r.title || r.Title,
      description: r.description || null,
      code: r.couponcode || r.CouponCode || null,
      startsAt: parseDate(r.startDate),
      endsAt: parseDate(r.endDate),
      terms: r.restrictions || null,
      trackingUrl: r.trackingURL || r.TrackingURL || null,
      categoryHint: r.category || null,
      raw: r,
    }));
  },
};
