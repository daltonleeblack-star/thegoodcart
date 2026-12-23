import { fetchWithRetry } from "@/lib/http";
import { dateWindows, parseDate } from "../parse";
import { requireCreds, toCents, type Connector, type ConnectorContext, type NormalizedCommission } from "../types";

// Awin Publisher API — https://wiki.awin.com/index.php/Publisher_API
const auth = (ctx: ConnectorContext) => ({ Authorization: `Bearer ${ctx.credentials.apiToken}`, "Content-Type": "application/json" });
const AWIN_CALL_GAP_MS = 4_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const STATUS: Record<string, NormalizedCommission["status"]> = { pending: "PENDING", approved: "APPROVED", declined: "REVERSED", deleted: "REVERSED" };

type AwinPromo = {
  promotionId: number; type: string; advertiser: { id: number; name: string }; title: string; description?: string; terms?: string;
  startDate?: string; endDate?: string; url?: string; urlTracking?: string; voucher?: { code?: string; exclusive?: boolean };
};

export const awin: Connector = {
  key: "awin",
  name: "Awin",
  website: "https://www.awin.com",
  docsUrl: "https://wiki.awin.com/index.php/Publisher_API",
  summary: "Vouchers and promotions (Offers API), joined programmes, and transactions.",
  credentialFields: [
    { name: "apiToken", label: "API Token", secret: true, required: true, help: "Awin → Toolbox → API Credentials" },
    { name: "publisherId", label: "Publisher ID", required: true },
  ],
  capabilities: { promotions: true, advertisers: true, commissions: true, deepLinks: true },
  setupNotes: ["Transactions are fetched in windows of up to 31 days (Awin limit).", "ShareASale programs migrated to Awin are imported through this connector."],
  async testConnection(ctx) {
    requireCreds(ctx, ["apiToken", "publisherId"]);
    const res = await fetchWithRetry(`https://api.awin.com/publishers/${ctx.credentials.publisherId}/programmes?relationship=joined`, { headers: auth(ctx) }, { retries: 1, label: "Awin test" });
    const rows = (await res.json()) as unknown[];
    return { ok: true, message: `Connected. ${rows.length} joined programme(s).` };
  },
  async fetchAdvertisers(ctx) {
    requireCreds(ctx, ["apiToken", "publisherId"]);
    const res = await fetchWithRetry(`https://api.awin.com/publishers/${ctx.credentials.publisherId}/programmes?relationship=joined`, { headers: auth(ctx) }, { label: "Awin programmes" });
    const rows = (await res.json()) as Record<string, string | number>[];
    return rows.map((p) => ({
      advertiserId: String(p.id),
      name: String(p.name),
      websiteUrl: (p.displayUrl as string) || null,
      programStatus: "ACTIVE" as const,
      trackingUrlTemplate: `https://www.awin1.com/cread.php?awinmid=${p.id}&awinaffid=${ctx.credentials.publisherId}&clickref={subid}&ued={url}`,
      deepLinkEnabled: true,
      currency: (p.currencyCode as string) || "USD",
      raw: p,
    }));
  },
  async fetchPromotions(ctx) {
    requireCreds(ctx, ["apiToken", "publisherId"]);
    const out = [];
    for (let page = 1; page <= 20; page++) {
      const res = await fetchWithRetry(`https://api.awin.com/publisher/${ctx.credentials.publisherId}/promotions`, {
        method: "POST", headers: auth(ctx),
        body: JSON.stringify({ filters: { membership: "joined", status: "active", type: "all" }, pagination: { page, pageSize: 200 } }),
      }, { label: "Awin promotions" });
      const json = (await res.json()) as { data: AwinPromo[]; pagination?: { total: number } };
      out.push(...json.data.map((p) => ({
        externalId: String(p.promotionId),
        advertiserId: String(p.advertiser.id),
        advertiserName: p.advertiser.name,
        title: p.title,
        description: p.description || null,
        code: p.voucher?.code || null,
        offerTypeHint: p.type,
        isExclusive: !!p.voucher?.exclusive,
        startsAt: parseDate(p.startDate),
        endsAt: parseDate(p.endDate),
        terms: p.terms || null,
        trackingUrl: p.urlTracking || null,
        landingUrl: p.url || null,
        raw: p,
      })));
      if (json.data.length < 200) break;
    }
    ctx.log(`Awin: ${out.length} promotions`);
    return out;
  },
  async fetchCommissions(ctx, since) {
    requireCreds(ctx, ["apiToken", "publisherId"]);
    const out = [];
    // Fixed window list. The old loop compared each window's end (Date.now() at that moment) with a fresh
    // new Date() a few ms later, so it never finished: it kept asking Awin for ever-tinier windows ending "now",
    // which is what tripped Awin's rate limit (429) every day and, once calls were spaced out, hung until timeout.
    const windows = dateWindows(new Date(Math.max(since.getTime(), Date.now() - 365 * 86_400_000)), new Date(), 30);
    for (const [i, [start, end]] of windows.entries()) {
      // Awin's legacy publisher endpoints (transactions included) allow 20 calls/minute per user.
      if (i > 0) await sleep(AWIN_CALL_GAP_MS);
      const q = `startDate=${start.toISOString().slice(0, 19)}&endDate=${end.toISOString().slice(0, 19)}&timezone=UTC&dateType=transaction`;
      ctx.log(`Awin: requesting transactions ${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`);
      const res = await fetchWithRetry(`https://api.awin.com/publishers/${ctx.credentials.publisherId}/transactions/?${q}`, { headers: auth(ctx) }, { label: "Awin transactions", retries: 2, maxWaitMs: 15_000 });
      const rows = (await res.json()) as Record<string, any>[];
      ctx.log(`Awin: ${rows.length} transaction(s) in that window`);
      out.push(...rows.map((t) => ({
        externalId: String(t.id),
        advertiserId: String(t.advertiserId),
        orderDate: parseDate(t.transactionDate) ?? new Date(),
        saleAmountCents: toCents(t.saleAmount?.amount),
        commissionCents: toCents(t.commissionAmount?.amount) ?? 0,
        currency: t.commissionAmount?.currency || "USD",
        status: t.paidToPublisher ? ("PAID" as const) : STATUS[t.commissionStatus] ?? "PENDING",
        clickRef: t.clickRefs?.clickRef || null,
        raw: t,
      })));
    }
    return out;
  },
};
