import { db } from "@/lib/db";
import { activeDealWhere, computeScore } from "@/lib/deals";
import { logActivity, raiseAlert, resolveAlertByKey } from "@/lib/log";
import { parseJson } from "@/lib/json";
import { resolveDestination } from "@/lib/tracking";
import { hostOf } from "@/lib/utils";
import { CONNECTORS, connectorContext } from "@/lib/affiliate/registry";
import { isUnsubscribedError, listUnsubscribedSince, mlIsConnected, upsertSubscriber } from "@/lib/email/mailerlite";
import { prepareCampaign, type NewsletterType } from "@/lib/email/newsletter";
import { importPromotions } from "./pipeline";
import { checkQuality } from "./quality";
import { classifyLinkCheck, clearLinkBrokenFlag } from "./link-status";

export type JobContext = { log: (line: string) => void; config: Record<string, unknown>; triggeredBy: string };
export type JobResult = { status?: "SUCCESS" | "PARTIAL" | "SKIPPED"; stats?: Record<string, unknown> };
export type JobDef = { key: string; name: string; description: string; intervalMinutes: number; run: (ctx: JobContext) => Promise<JobResult> };

const enabledAffiliateIntegrations = () => db.integration.findMany({ where: { kind: "AFFILIATE", isEnabled: true, status: { in: ["CONNECTED", "CONFIGURED"] } } });

export const JOBS: JobDef[] = [
  {
    key: "import-promotions",
    name: "Import promotions",
    description: "Pulls new and updated deals and codes from every enabled affiliate network, then dedupes, cleans, categorizes and applies publishing rules.",
    intervalMinutes: 360,
    async run({ log }) {
      const integrations = await enabledAffiliateIntegrations();
      if (!integrations.length) { log("No enabled affiliate integrations. Configure one in Admin → Integrations."); return { status: "SKIPPED" }; }
      const stats: Record<string, unknown> = {};
      let failures = 0;
      for (const integ of integrations) {
        const connector = CONNECTORS[integ.key];
        if (!connector?.fetchPromotions) { log(`${integ.name}: no promotions feed; skipped.`); continue; }
        try {
          const promos = await connector.fetchPromotions(await connectorContext(integ.key, log));
          stats[integ.key] = await importPromotions(integ.key, promos, log);
          log(`${integ.name}: ${JSON.stringify(stats[integ.key])}`);
          await resolveAlertByKey(`import-failed:${integ.key}`);
        } catch (e) {
          failures++;
          const msg = e instanceof Error ? e.message : String(e);
          stats[integ.key] = { error: msg };
          log(`${integ.name}: FAILED ${msg}`);
          await db.integration.update({ where: { id: integ.id }, data: { lastError: msg, status: "ERROR" } });
          await raiseAlert({ severity: "WARNING", type: "IMPORT_FAILED", message: `${integ.name} import failed: ${msg}`, entityType: "Integration", entityId: integ.id, dedupeKey: `import-failed:${integ.key}` });
        }
      }
      if (failures === integrations.length) throw new Error("All imports failed");
      return { status: failures ? "PARTIAL" : "SUCCESS", stats };
    },
  },
  {
    key: "deal-lifecycle",
    name: "Deal lifecycle",
    description: "Publishes scheduled deals, expires ended ones (they're archived, never deleted), refreshes relevance scores and retailer popularity.",
    intervalMinutes: 15,
    async run({ log }) {
      const now = new Date();
      const published = await db.deal.updateMany({ where: { status: "SCHEDULED", publishAt: { lte: now } }, data: { status: "PUBLISHED" } });
      const expiring = await db.deal.findMany({ where: { status: { in: ["PUBLISHED", "SCHEDULED", "PENDING_REVIEW"] }, endsAt: { lte: now } }, select: { id: true, title: true } });
      if (expiring.length) {
        await db.deal.updateMany({ where: { id: { in: expiring.map((d) => d.id) } }, data: { status: "EXPIRED" } });
        await logActivity("SYSTEM", "deal.expire", `Expired ${expiring.length} deal(s) past their end date`, { details: expiring.slice(0, 50) });
      }
      const active = await db.deal.findMany({ where: activeDealWhere(now) });
      for (const d of active) {
        const score = computeScore(d, now);
        if (score !== d.score) await db.deal.update({ where: { id: d.id }, data: { score } });
      }
      const endingSoon = active.filter((d) => d.endsAt && d.endsAt.getTime() - now.getTime() < 72 * 3_600_000).length;
      const since = new Date(now.getTime() - 30 * 86_400_000);
      const clicks = await db.click.groupBy({ by: ["retailerId"], where: { createdAt: { gte: since }, isBot: false }, _count: true });
      for (const c of clicks) await db.retailer.update({ where: { id: c.retailerId }, data: { popularity: c._count } });
      log(`Published ${published.count} scheduled, expired ${expiring.length}, rescored ${active.length}, ${endingSoon} ending within 72h.`);
      return { stats: { published: published.count, expired: expiring.length, rescored: active.length, endingSoon } };
    },
  },
  {
    key: "data-quality",
    name: "Data quality review",
    description: "Re-checks live and queued deals for missing info, bad URLs, conflicting dates, suspicious offers and shopper failure reports. Flags them for review; it never edits content.",
    intervalMinutes: 60,
    async run({ log }) {
      const deals = await db.deal.findMany({ where: { status: { in: ["PUBLISHED", "PENDING_REVIEW", "SCHEDULED"] } }, include: { program: { select: { trackingUrlTemplate: true } }, retailer: { select: { websiteUrl: true } } } });
      let flagged = 0, needsAttention = 0;
      for (const d of deals) {
        const keep = parseJson<string[]>(d.flags, []).filter((f) => ["duplicate", "pending-update", "link-broken"].includes(f));
        const flags = [...new Set([...keep, ...checkQuality({ ...d, originalUrl: d.originalUrl ?? d.retailer.websiteUrl, hasProgramTemplate: !!d.program?.trackingUrlTemplate })])];
        if (JSON.stringify(flags) !== d.flags) await db.deal.update({ where: { id: d.id }, data: { flags: JSON.stringify(flags) } });
        if (flags.length) flagged++;
        if (d.status === "PUBLISHED" && flags.includes("many-failure-reports")) {
          needsAttention++;
          await raiseAlert({ severity: "WARNING", type: "DATA_QUALITY", message: `Shoppers report "${d.title}" isn't working (${d.workedNo} no / ${d.expiredReports} expired reports). Re-verify or unpublish.`, entityType: "Deal", entityId: d.id, dedupeKey: `failing-deal:${d.id}` });
        }
      }
      log(`Checked ${deals.length}; ${flagged} have flags; ${needsAttention} live deals need attention.`);
      return { stats: { checked: deals.length, flagged, needsAttention } };
    },
  },
  {
    key: "link-monitor",
    name: "Link monitor",
    description: "Follows affiliate links for live deals (oldest-checked first) and alerts on broken links or failed redirects. Tracking parameters are never altered.",
    intervalMinutes: 180,
    async run({ log, config }) {
      const batch = Number(config.batchSize ?? 25);
      const deals = await db.deal.findMany({
        where: activeDealWhere(), include: { program: true, integration: true, retailer: true, linkChecks: { orderBy: { checkedAt: "desc" }, take: 2 } },
      });
      deals.sort((a, b) => (a.linkChecks[0]?.checkedAt?.getTime() ?? 0) - (b.linkChecks[0]?.checkedAt?.getTime() ?? 0));
      let ok = 0, broken = 0, inconclusive = 0;
      for (const d of deals.slice(0, batch)) {
        const dest = resolveDestination({ dealTrackingUrl: d.trackingUrl, dealOriginalUrl: d.originalUrl, retailerUrl: d.retailer.websiteUrl, program: d.program, integration: d.integration, clickId: "linkcheck" });
        if (!dest.url) continue;
        const started = Date.now();
        let statusCode: number | null = null, finalHost: string | null = null, error: string | null = null;
        try {
          const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12_000);
          const res = await fetch(dest.url, { redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; TheGoodCartLinkCheck/1.0)" } });
          clearTimeout(t);
          statusCode = res.status; finalHost = hostOf(res.url);
          await res.body?.cancel();
        } catch (e) { error = e instanceof Error ? e.message : String(e); }
        // Many retailers block automated requests (401/403/405/429, and Amazon's 503); that's inconclusive, not broken.
        const status = classifyLinkCheck(statusCode, error);
        const isBroken = status === "broken";
        const isInconclusive = status === "inconclusive";
        await db.linkCheck.create({ data: { dealId: d.id, url: dest.url, ok: !isBroken, statusCode, finalHost, error, durationMs: Date.now() - started } });
        if (isBroken) {
          broken++;
          const prevBroken = d.linkChecks[0] && !d.linkChecks[0].ok;
          if (prevBroken) { // two failures in a row before alerting
            const flags = [...new Set([...parseJson<string[]>(d.flags, []), "link-broken"])];
            await db.deal.update({ where: { id: d.id }, data: { flags: JSON.stringify(flags) } });
            await raiseAlert({ severity: "WARNING", type: "LINK_BROKEN", message: `Link for "${d.title}" (${d.retailer.name}) failed twice: ${error ?? `HTTP ${statusCode}`}.`, entityType: "Deal", entityId: d.id, dedupeKey: `link:${d.id}` });
          }
        } else {
          if (isInconclusive) inconclusive++; else ok++;
          await resolveAlertByKey(`link:${d.id}`);
          // A link that works again (or is only bot-blocked) shouldn't stay flagged as broken.
          const current = parseJson<string[]>(d.flags, []);
          if (current.includes("link-broken")) {
            await db.deal.update({ where: { id: d.id }, data: { flags: JSON.stringify(clearLinkBrokenFlag(current)) } });
          }
        }
      }
      log(`Checked ${Math.min(batch, deals.length)} links: ${ok} ok, ${inconclusive} inconclusive (bot-blocked), ${broken} failed.`);
      return { stats: { ok, inconclusive, broken } };
    },
  },
  {
    key: "newsletter-prepare",
    name: "Weekly newsletter preparation",
    description: "Every week, selects the best active deals and drafts The Weekly Cart for your approval. It never sends anything.",
    intervalMinutes: 7 * 24 * 60,
    async run({ log, config }) {
      const types = (config.types as NewsletterType[] | undefined) ?? ["WEEKLY_CART"];
      const ids: string[] = [];
      for (const t of types) { const c = await prepareCampaign(t); ids.push(c.id); log(`Prepared ${c.name} (${c.status}).`); }
      return { stats: { prepared: ids.length, ids } };
    },
  },
  {
    key: "subscriber-sync",
    name: "MailerLite subscriber sync",
    description: "Sends new consented signups to MailerLite and pulls unsubscribes back so they're honored here too.",
    intervalMinutes: 30,
    async run({ log }) {
      if (!(await mlIsConnected())) { log("MailerLite isn't connected yet. Signups are stored locally and will sync once it is."); return { status: "SKIPPED" }; }
      const pending = await db.subscriber.findMany({ where: { syncStatus: { in: ["PENDING", "ERROR"] }, status: "ACTIVE", consent: true }, take: 200 });
      let synced = 0, failed = 0;
      for (const s of pending) {
        try {
          const tags = parseJson<string[]>(s.tags, []);
          const newsletters = tags.filter((t) => t.startsWith("newsletter:")).map((t) => t.slice(11));
          const id = await upsertSubscriber({ email: s.email, firstName: s.firstName, interests: parseJson<string[]>(s.interests, []), newsletters: newsletters.length ? newsletters : ["WEEKLY_CART"], consentAt: s.consentAt });
          await db.subscriber.update({ where: { id: s.id }, data: { espContactId: id, syncStatus: "SYNCED", lastSyncedAt: new Date(), syncError: null } });
          synced++;
        } catch (e) {
          // Unsubscribed in MailerLite: honor that here instead of retrying forever.
          if (isUnsubscribedError(e)) { await db.subscriber.update({ where: { id: s.id }, data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date(), syncStatus: "SKIPPED", syncError: null } }); continue; }
          failed++;
          await db.subscriber.update({ where: { id: s.id }, data: { syncStatus: "ERROR", syncError: e instanceof Error ? e.message.slice(0, 300) : String(e) } });
        }
      }
      const last = await db.setting.findUnique({ where: { key: "ml.lastUnsubPull" } });
      const since = last ? new Date(last.value) : new Date(Date.now() - 30 * 86_400_000);
      const unsubs = await listUnsubscribedSince(since);
      const r = await db.subscriber.updateMany({ where: { email: { in: unsubs }, status: "ACTIVE" }, data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() } });
      await db.setting.upsert({ where: { key: "ml.lastUnsubPull" }, update: { value: new Date().toISOString() }, create: { key: "ml.lastUnsubPull", value: new Date().toISOString() } });
      if (failed) await raiseAlert({ severity: "WARNING", type: "SYNC_FAILED", message: `${failed} subscriber(s) failed to sync to MailerLite.`, dedupeKey: "ml-sync-failed" });
      log(`Synced ${synced}, failed ${failed}, honored ${r.count} unsubscribe(s).`);
      return { status: failed ? "PARTIAL" : "SUCCESS", stats: { synced, failed, unsubscribed: r.count } };
    },
  },
  {
    key: "commission-import",
    name: "Commission import",
    description: "Pulls reported transactions from networks that support it. Statuses (pending, approved, paid, reversed) come straight from the network.",
    intervalMinutes: 24 * 60,
    async run({ log }) {
      const integrations = (await enabledAffiliateIntegrations()).filter((i) => CONNECTORS[i.key]?.fetchCommissions);
      if (!integrations.length) { log("No connected networks with commission reporting."); return { status: "SKIPPED" }; }
      let upserted = 0, failures = 0;
      for (const integ of integrations) {
        const since = new Date(Date.now() - 45 * 86_400_000);
        let rows;
        try {
          rows = await CONNECTORS[integ.key].fetchCommissions!(await connectorContext(integ.key, log), since);
          await resolveAlertByKey(`commission-failed:${integ.key}`);
        } catch (e) {
          // One network failing shouldn't stop the others from importing.
          failures++;
          const msg = e instanceof Error ? e.message : String(e);
          log(`${integ.name}: FAILED ${msg}`);
          await raiseAlert({ severity: "WARNING", type: "IMPORT_FAILED", message: `${integ.name} commission import failed: ${msg}`, entityType: "Integration", entityId: integ.id, dedupeKey: `commission-failed:${integ.key}` });
          continue;
        }
        for (const r of rows) {
          const program = r.advertiserId ? await db.affiliateProgram.findUnique({ where: { integrationId_advertiserId: { integrationId: integ.id, advertiserId: r.advertiserId } } }) : null;
          const click = r.clickRef ? await db.click.findUnique({ where: { id: r.clickRef }, select: { id: true, dealId: true } }) : null;
          await db.commissionRecord.upsert({
            where: { integrationId_externalId: { integrationId: integ.id, externalId: r.externalId } },
            update: { status: r.status, commissionCents: r.commissionCents, saleAmountCents: r.saleAmountCents ?? null, rawData: JSON.stringify(r.raw) },
            create: { integrationId: integ.id, externalId: r.externalId, retailerId: program?.retailerId, dealId: click?.dealId, clickId: click?.id, orderDate: r.orderDate, saleAmountCents: r.saleAmountCents ?? null, commissionCents: r.commissionCents, currency: r.currency, status: r.status, rawData: JSON.stringify(r.raw), importBatch: `api:${new Date().toISOString().slice(0, 10)}` },
          });
          upserted++;
        }
        log(`${integ.name}: ${rows.length} transactions.`);
      }
      if (failures === integrations.length) throw new Error("All commission imports failed");
      return { status: failures ? "PARTIAL" : "SUCCESS", stats: { upserted, failures } };
    },
  },
];

export const getJobDef = (key: string) => JOBS.find((j) => j.key === key);
