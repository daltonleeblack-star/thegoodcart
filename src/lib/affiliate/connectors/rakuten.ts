import { fetchWithRetry } from "@/lib/http";
import { num, parseCsv, parseDate, xmlItems } from "../parse";
import { requireCreds, toCents, type Connector, type ConnectorContext } from "../types";

// Rakuten Advertising — token endpoint + Coupon Web Service 1.0 (XML) + Advertisers v2.
// https://developers.rakutenadvertising.com
async function accessToken(ctx: ConnectorContext) {
  const res = await fetchWithRetry("https://api.linksynergy.com/token", {
    method: "POST",
    headers: { Authorization: `Bearer ${ctx.credentials.tokenKey}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ scope: ctx.credentials.sid }).toString(),
  }, { retries: 1, label: "Rakuten token" });
  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}

export const rakuten: Connector = {
  key: "rakuten",
  name: "Rakuten Advertising",
  website: "https://rakutenadvertising.com",
  docsUrl: "https://developers.rakutenadvertising.com",
  summary: "Coupons via the Coupon Web Service, approved advertisers, and an optional signature-orders report.",
  credentialFields: [
    { name: "tokenKey", label: "Token Key (Base64 client id:secret)", secret: true, required: true, help: "Rakuten Developer portal → Web Services → Token key" },
    { name: "sid", label: "Site ID (SID)", required: true },
  ],
  settingFields: [{ name: "ordersReportUrl", label: "Signature orders report URL (CSV)", help: "Optional: a saved Advanced Report URL including its token. Used for commission imports." }],
  capabilities: { promotions: true, advertisers: true, commissions: true, deepLinks: true },
  setupNotes: ["Commission import needs a saved 'Signature Orders' report URL in settings.", "Deep links use https://click.linksynergy.com/deeplink?id={SID}&mid={MID}&murl={url}&u1={subid}."],
  async testConnection(ctx) {
    requireCreds(ctx, ["tokenKey", "sid"]);
    await accessToken(ctx);
    return { ok: true, message: "Connected. Access token issued." };
  },
  async fetchAdvertisers(ctx) {
    requireCreds(ctx, ["tokenKey", "sid"]);
    const token = await accessToken(ctx);
    const res = await fetchWithRetry("https://api.linksynergy.com/v2/advertisers?limit=200", { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }, { label: "Rakuten advertisers" });
    const json = (await res.json()) as { advertisers?: Record<string, any>[] };
    return (json.advertisers ?? []).map((a) => ({
      advertiserId: String(a.id),
      name: a.name,
      websiteUrl: a.url || null,
      programStatus: a.status === "active" || a.contract?.status === "approved" ? ("ACTIVE" as const) : ("PENDING" as const),
      trackingUrlTemplate: `https://click.linksynergy.com/deeplink?id=${ctx.credentials.sid}&mid=${a.id}&murl={url}&u1={subid}`,
      deepLinkEnabled: true,
      raw: a,
    }));
  },
  async fetchPromotions(ctx) {
    requireCreds(ctx, ["tokenKey", "sid"]);
    const token = await accessToken(ctx);
    const out = [];
    for (let page = 1; page <= 20; page++) {
      const res = await fetchWithRetry(`https://api.linksynergy.com/coupon/1.0?resultsperpage=500&pagenumber=${page}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/xml" } }, { label: "Rakuten coupons" });
      const links = xmlItems(await res.text(), "link");
      out.push(...links.map((l, i) => ({
        externalId: `${l.advertiserid}-${l.couponcode || ""}-${l.offerstartdate || ""}-${(l.offerdescription || "").slice(0, 40)}-${i}`.replace(/\s+/g, "_"),
        advertiserId: l.advertiserid,
        advertiserName: l.advertisername,
        title: l.offerdescription,
        code: l.couponcode || null,
        offerTypeHint: l.promotiontype || null,
        freeShipping: /free shipping/i.test(l.promotiontype || ""),
        startsAt: parseDate(l.offerstartdate),
        endsAt: parseDate(l.offerenddate),
        terms: l.couponrestriction || null,
        trackingUrl: l.clickurl || null,
        categoryHint: l.category || null,
        raw: l,
      })));
      if (links.length < 500) break;
    }
    ctx.log(`Rakuten: ${out.length} coupons`);
    return out;
  },
  async fetchCommissions(ctx) {
    const url = ctx.settings.ordersReportUrl;
    if (!url) { ctx.log("Rakuten: no orders report URL configured; skipping commissions."); return []; }
    const res = await fetchWithRetry(url, {}, { label: "Rakuten orders report" });
    return parseCsv(await res.text()).map((r) => ({
      externalId: `${r["Order ID"]}-${r["SKU Number"] || ""}`,
      advertiserId: r["Advertiser ID"] || r["MID"] || null,
      orderDate: parseDate(r["Transaction Date"] || r["Process Date"]) ?? new Date(),
      saleAmountCents: toCents(num(r["Sales"])),
      commissionCents: toCents(num(r["Total Commission"] || r["Commissions"])) ?? 0,
      currency: r["Currency"] || "USD",
      status: "PENDING" as const,
      clickRef: r["Member ID (U1)"] || null,
      raw: r,
    }));
  },
};
