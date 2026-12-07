import { fetchWithRetry, HttpError } from "@/lib/http";

/** CJ's 400 response when the publisher hasn't been approved by any advertiser yet. */
export const isNoJoinedAdvertisers = (e: unknown) => e instanceof HttpError && e.status === 400 && /No Joined Advertisers/i.test(e.body ?? e.message);
import { dateWindows, num, parseDate, xmlAttr, xmlItems } from "../parse";
import { requireCreds, toCents, type Connector, type ConnectorContext, type NormalizedCommission } from "../types";

// CJ Affiliate — Link Search API v2 (XML), Advertiser Lookup v2 (XML), Commission Detail (GraphQL).
// https://developers.cj.com
const auth = (ctx: ConnectorContext) => ({ Authorization: `Bearer ${ctx.credentials.personalAccessToken}` });

const STATUS: Record<string, NormalizedCommission["status"]> = { new: "PENDING", extended: "PENDING", locked: "APPROVED", closed: "PAID", corrected: "REVERSED" };

export const cj: Connector = {
  key: "cj",
  name: "CJ Affiliate",
  website: "https://www.cj.com",
  docsUrl: "https://developers.cj.com",
  summary: "Coupons & promotions from Link Search, joined advertisers, and commission detail.",
  credentialFields: [
    { name: "personalAccessToken", label: "Personal Access Token", secret: true, required: true, help: "developers.cj.com → Authentication → Personal Access Tokens" },
    { name: "companyId", label: "Company ID (CID)", required: true },
    { name: "websiteId", label: "Website ID (PID)", required: true, help: "The property ID tracking links are generated for." },
  ],
  capabilities: { promotions: true, advertisers: true, commissions: true, deepLinks: true },
  setupNotes: ["Only joined advertisers are imported.", "CJ deep links follow the pattern https://www.anrdoezrs.net/click-{PID}-{AID}?url={url}&sid={subid}."],
  async testConnection(ctx) {
    requireCreds(ctx, ["personalAccessToken", "companyId", "websiteId"]);
    const res = await fetchWithRetry(`https://advertiser-lookup.api.cj.com/v2/advertiser-lookup?requestor-cid=${ctx.credentials.companyId}&advertiser-ids=joined&records-per-page=1`, { headers: auth(ctx) }, { retries: 1, label: "CJ test" });
    const xml = await res.text();
    return { ok: true, message: `Connected. ${xmlAttr(xml, "advertisers", "total-matched") ?? "?"} joined advertiser(s).` };
  },
  async fetchAdvertisers(ctx) {
    requireCreds(ctx, ["personalAccessToken", "companyId", "websiteId"]);
    const out = [];
    for (let page = 1; page <= 20; page++) {
      const res = await fetchWithRetry(`https://advertiser-lookup.api.cj.com/v2/advertiser-lookup?requestor-cid=${ctx.credentials.companyId}&advertiser-ids=joined&records-per-page=100&page-number=${page}`, { headers: auth(ctx) }, { label: "CJ advertisers" });
      const items = xmlItems(await res.text(), "advertiser");
      out.push(...items.map((a) => ({
        advertiserId: a["advertiser-id"],
        name: a["advertiser-name"],
        websiteUrl: a["program-url"] || null,
        programStatus: (a["relationship-status"] === "joined" ? "ACTIVE" : "PENDING") as "ACTIVE" | "PENDING",
        trackingUrlTemplate: `https://www.anrdoezrs.net/click-${ctx.credentials.websiteId}-${a["advertiser-id"]}?url={url}&sid={subid}`,
        deepLinkEnabled: true,
        categoryHint: a["primary-category"] || null,
        raw: a,
      })));
      if (items.length < 100) break;
    }
    ctx.log(`CJ: ${out.length} advertisers`);
    return out;
  },
  async fetchPromotions(ctx) {
    requireCreds(ctx, ["personalAccessToken", "websiteId"]);
    const out = [];
    for (const type of ["coupon", "sale/discount", "free shipping"]) {
      for (let page = 1; page <= 10; page++) {
        const url = `https://link-search.api.cj.com/v2/link-search?website-id=${ctx.credentials.websiteId}&advertiser-ids=joined&promotion-type=${encodeURIComponent(type)}&records-per-page=100&page-number=${page}`;
        let res: Response;
        try {
          res = await fetchWithRetry(url, { headers: auth(ctx) }, { label: "CJ link search" });
        } catch (e) {
          // Before any advertiser approves you, CJ answers with a 400 "No Joined Advertisers". That's an empty feed, not a broken connection.
          if (isNoJoinedAdvertisers(e)) { ctx.log("CJ: no joined advertisers yet, so there are no promotions to import."); return []; }
          throw e;
        }
        const links = xmlItems(await res.text(), "link");
        out.push(...links.map((l) => ({
          externalId: l["link-id"],
          advertiserId: l["advertiser-id"],
          advertiserName: l["advertiser-name"],
          title: l["link-name"],
          description: l.description || null,
          code: l["coupon-code"] || null,
          offerTypeHint: l["promotion-type"] || type,
          freeShipping: type === "free shipping",
          startsAt: parseDate(l["promotion-start-date"]),
          endsAt: parseDate(l["promotion-end-date"]),
          trackingUrl: l.clickUrl || null,
          landingUrl: l.destination || null,
          categoryHint: l.category || null,
          raw: l,
        })));
        if (links.length < 100) break;
      }
    }
    ctx.log(`CJ: ${out.length} promotions`);
    return out;
  },
  async fetchCommissions(ctx, since) {
    requireCreds(ctx, ["personalAccessToken", "companyId"]);
    // CJ rejects date ranges over 31 days, so query in 30-day windows.
    const out = [];
    for (const [start, end] of dateWindows(since, new Date(), 30)) {
      const query = `{ publisherCommissions(forPublishers: ["${ctx.credentials.companyId}"], sincePostingDate: "${start.toISOString()}", beforePostingDate: "${end.toISOString()}") { records { commissionId actionStatus postingDate eventDate advertiserId pubCommissionAmountUsd saleAmountUsd shopperId } } }`;
      const res = await fetchWithRetry("https://commissions.api.cj.com/query", { method: "POST", headers: { ...auth(ctx), "Content-Type": "application/json" }, body: JSON.stringify({ query }) }, { label: "CJ commissions" });
      const json = (await res.json()) as { data?: { publisherCommissions?: { records?: Record<string, string>[] } } };
      out.push(...(json.data?.publisherCommissions?.records ?? []).map((r) => ({
        externalId: r.commissionId,
        advertiserId: r.advertiserId,
        orderDate: parseDate(r.eventDate) ?? parseDate(r.postingDate) ?? new Date(),
        saleAmountCents: toCents(num(r.saleAmountUsd)),
        commissionCents: toCents(num(r.pubCommissionAmountUsd)) ?? 0,
        currency: "USD",
        status: STATUS[r.actionStatus] ?? "PENDING",
        clickRef: r.shopperId || null,
        raw: r,
      })));
    }
    return out;
  },
};
