import { fetchWithRetry } from "@/lib/http";
import { num, parseDate } from "../parse";
import { requireCreds, toCents, type Connector, type ConnectorContext, type NormalizedCommission } from "../types";

// Impact.com Partner (Mediapartners) REST API — https://integrations.impact.com/impact-publisher/reference
const base = (ctx: ConnectorContext) => `https://api.impact.com/Mediapartners/${encodeURIComponent(ctx.credentials.accountSid)}`;
const headers = (ctx: ConnectorContext) => ({
  Accept: "application/json",
  Authorization: `Basic ${Buffer.from(`${ctx.credentials.accountSid}:${ctx.credentials.authToken}`).toString("base64")}`,
});

async function paged<T>(ctx: ConnectorContext, path: string, key: string, maxPages = 20): Promise<T[]> {
  const out: T[] = [];
  let next: string | null = `${base(ctx)}${path}`;
  for (let i = 0; next && i < maxPages; i++) {
    const res = await fetchWithRetry(next, { headers: headers(ctx) }, { label: `Impact ${key}` });
    const json = (await res.json()) as Record<string, unknown>;
    out.push(...((json[key] as T[]) ?? []));
    const np = json["@nextpageuri"] as string | undefined;
    next = np ? `https://api.impact.com${np}` : null;
  }
  ctx.log(`Impact: fetched ${out.length} ${key}`);
  return out;
}

const STATUS: Record<string, NormalizedCommission["status"]> = { PENDING: "PENDING", APPROVED: "APPROVED", REVERSED: "REVERSED" };

export const impact: Connector = {
  key: "impact",
  name: "Impact",
  website: "https://impact.com",
  docsUrl: "https://integrations.impact.com/impact-publisher/reference",
  summary: "Campaigns, promo codes / deals (Promotions) and Actions (commissions) via the Partner API.",
  credentialFields: [
    { name: "accountSid", label: "Account SID", required: true, help: "Impact → Settings → API → Account SID" },
    { name: "authToken", label: "Auth Token", secret: true, required: true, help: "Read-only token is enough for imports." },
  ],
  capabilities: { promotions: true, advertisers: true, commissions: true, deepLinks: true },
  setupNotes: [
    "Use a read-only API token where possible.",
    "Promotions only return for brands (campaigns) you're approved to promote.",
    "Tracking links include Impact's own parameters; they're stored and used verbatim.",
  ],
  async testConnection(ctx) {
    requireCreds(ctx, ["accountSid", "authToken"]);
    const res = await fetchWithRetry(`${base(ctx)}/Campaigns?PageSize=1`, { headers: headers(ctx) }, { retries: 1, label: "Impact test" });
    const json = (await res.json()) as { "@total"?: string };
    return { ok: true, message: `Connected. ${json["@total"] ?? "?"} campaign(s) visible.` };
  },
  async fetchAdvertisers(ctx) {
    requireCreds(ctx, ["accountSid", "authToken"]);
    const rows = await paged<Record<string, string>>(ctx, "/Campaigns?PageSize=100", "Campaigns");
    return rows.map((c) => ({
      advertiserId: String(c.CampaignId),
      name: c.AdvertiserName || c.CampaignName,
      websiteUrl: c.CampaignUrl || null,
      programStatus: c.ContractStatus === "Active" ? "ACTIVE" : c.ContractStatus === "Expired" ? "ENDED" : "PENDING",
      trackingUrlTemplate: c.TrackingLink ? `${c.TrackingLink}${c.TrackingLink.includes("?") ? "&" : "?"}subId1={subid}&u={url}` : null,
      deepLinkEnabled: c.AllowsDeeplinking === "true",
      raw: c,
    }));
  },
  async fetchPromotions(ctx) {
    requireCreds(ctx, ["accountSid", "authToken"]);
    const rows = await paged<Record<string, string>>(ctx, "/Promotions?PageSize=100", "Promotions");
    return rows.filter((p) => p.State !== "EXPIRED").map((p) => ({
      externalId: String(p.Id),
      advertiserId: String(p.CampaignId),
      advertiserName: p.CampaignName,
      title: p.Name,
      description: p.Description || null,
      code: p.PromoCode || null,
      offerTypeHint: p.DiscountType || p.PromotionType || null,
      discountPercent: num(p.DiscountPercent),
      discountAmount: num(p.DiscountAmount),
      freeShipping: /free\s*ship/i.test(`${p.DiscountType} ${p.Name}`),
      startsAt: parseDate(p.StartDate),
      endsAt: parseDate(p.EndDate),
      terms: p.Restrictions || p.Notes || null,
      trackingUrl: p.TrackingLink || null,
      landingUrl: p.LandingPageUrl || null,
      currency: p.DiscountCurrency || "USD",
      raw: p,
    }));
  },
  async fetchCommissions(ctx, since) {
    requireCreds(ctx, ["accountSid", "authToken"]);
    const start = since.toISOString().slice(0, 19) + "Z";
    const end = new Date().toISOString().slice(0, 19) + "Z";
    const rows = await paged<Record<string, string>>(ctx, `/Actions?ActionDateStart=${start}&ActionDateEnd=${end}&PageSize=100`, "Actions");
    return rows.map((a) => ({
      externalId: String(a.Id),
      advertiserId: String(a.CampaignId),
      orderDate: parseDate(a.EventDate) ?? new Date(),
      saleAmountCents: toCents(num(a.Amount)),
      commissionCents: toCents(num(a.Payout)) ?? 0,
      currency: a.Currency || "USD",
      status: a.ClearedDate ? "PAID" : STATUS[a.State] ?? "PENDING",
      clickRef: a.SubId1 || null,
      raw: a,
    }));
  },
};
