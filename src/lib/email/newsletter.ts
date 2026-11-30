import { db } from "@/lib/db";
import { activeDealWhere, dealCardInclude, savingsLabel, type DealCardData } from "@/lib/deals";
import { NEWSLETTERS } from "@/lib/constants";
import { formatDate, siteUrl } from "@/lib/utils";
import { parseJson } from "@/lib/json";
import { raiseAlert, logActivity } from "@/lib/log";

export type NewsletterType = keyof typeof NEWSLETTERS;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Picks deals for a newsletter: best value and engagement first, max two per retailer, never expired. */
export async function selectDeals(type: NewsletterType, opts: { segment?: string | null; limit?: number } = {}) {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const where = {
    AND: [
      activeDealWhere(now),
      { isDemo: process.env.DEMO_MODE === "true" ? undefined : false },
      { OR: [{ endsAt: null }, { endsAt: { gt: new Date(now.getTime() + 24 * 3_600_000) } }] }, // don't email something that dies tomorrow
      type === "FRESH_FINDS" ? { createdAt: { gte: weekAgo } } : {},
      type === "SEASONAL_SAVINGS" ? { seasonalTag: { not: null } } : {},
      type === "CATEGORY_PICKS" && opts.segment ? { category: { interestTag: opts.segment } } : {},
    ],
  };
  const pool = await db.deal.findMany({ where, include: dealCardInclude, orderBy: [{ isEditorsPick: "desc" }, { score: "desc" }], take: 80 });
  const perRetailer = new Map<string, number>();
  const chosen: DealCardData[] = [];
  for (const d of pool) {
    const n = perRetailer.get(d.retailerId) ?? 0;
    if (n >= 2) continue;
    perRetailer.set(d.retailerId, n + 1);
    chosen.push(d);
    if (chosen.length >= (opts.limit ?? 10)) break;
  }
  return chosen;
}

function intro(type: NewsletterType, deals: DealCardData[]) {
  const stores = [...new Set(deals.map((d) => d.retailer.name))].slice(0, 3);
  switch (type) {
    case "WEEKLY_CART": return `This week's cart is full of good finds${stores.length ? `, including offers from ${stores.join(", ")}` : ""}. Every deal below was active when we put this together.`;
    case "FRESH_FINDS": return "Just added: the newest codes and offers on The Good Cart this week.";
    case "SEASONAL_SAVINGS": return "The season's best promotions, gathered in one place so you can shop ahead and save.";
    case "CATEGORY_PICKS": return "Picked for the interests you told us about.";
  }
}

export async function prepareCampaign(type: NewsletterType, opts: { segment?: string | null; preparedBy?: string } = {}) {
  const deals = await selectDeals(type, { segment: opts.segment });
  const meta = NEWSLETTERS[type];
  const top = deals[0];
  const subject = top ? `${meta.name}: ${savingsLabel(top)} at ${top.retailer.name} + ${Math.max(0, deals.length - 1)} more` : `${meta.name}: this week's good finds`;
  const campaign = await db.newsletterCampaign.create({
    data: {
      type, name: `${meta.name} · ${formatDate(new Date())}`, subject: subject.slice(0, 120),
      preheader: "Shop smarter. Find more. Save well.", intro: intro(type, deals), segment: opts.segment ?? null,
      dealIds: JSON.stringify(deals.map((d) => d.id)), status: deals.length ? "PENDING_APPROVAL" : "DRAFT", preparedBy: opts.preparedBy ?? "SYSTEM",
    },
  });
  const html = await renderCampaignHtml(campaign.id);
  await db.newsletterCampaign.update({ where: { id: campaign.id }, data: { html } });
  await logActivity(opts.preparedBy && opts.preparedBy !== "SYSTEM" ? { id: opts.preparedBy } : "SYSTEM", "newsletter.prepare", `Prepared ${campaign.name} with ${deals.length} deals`, { entityType: "NewsletterCampaign", entityId: campaign.id });
  await raiseAlert({ severity: "INFO", type: "NEWSLETTER_READY", message: `${campaign.name} is ready for your review. Nothing will be sent until you approve and schedule it.`, entityType: "NewsletterCampaign", entityId: campaign.id, dedupeKey: `newsletter:${campaign.id}` });
  return campaign;
}

export async function renderCampaignHtml(campaignId: string) {
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id: campaignId } });
  const ids = parseJson<string[]>(c.dealIds, []);
  const found = await db.deal.findMany({ where: { id: { in: ids } }, include: dealCardInclude });
  const deals = ids.map((id) => found.find((d) => d.id === id)).filter(Boolean) as DealCardData[];
  return emailTemplate({ title: NEWSLETTERS[c.type as NewsletterType]?.name ?? c.name, preheader: c.preheader ?? "", intro: c.intro ?? "", deals, campaignId: c.id });
}

export function emailTemplate(p: { title: string; preheader: string; intro: string; deals: DealCardData[]; campaignId: string }) {
  const F = "#1F3329", F2 = "#2E4A3D", B = "#B08D57", P = "#ECE7DC";
  const serif = "Spectral, Georgia, 'Times New Roman', serif";
  const sans = "'Space Grotesk', 'Helvetica Neue', Arial, sans-serif";
  const utm = `utm_source=mailerlite&utm_medium=email&utm_campaign=${encodeURIComponent(p.campaignId)}`;
  const rows = p.deals.map((d) => `
      <tr><td style="padding:0 32px 16px 32px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #DCD5C6;border-radius:10px;">
          <tr><td style="padding:20px 22px;">
            <p style="margin:0 0 6px 0;font:600 12px/1.2 ${sans};letter-spacing:.08em;text-transform:uppercase;color:${F2};">${esc(d.retailer.name)}${d.isExclusive ? ` &nbsp;<span style="color:${B};">Exclusive</span>` : ""}</p>
            <p style="margin:0 0 6px 0;font:500 22px/1.25 ${serif};color:${F};">${esc(savingsLabel(d))}</p>
            <p style="margin:0 0 12px 0;font:400 15px/1.5 ${sans};color:#3B4A42;">${esc(d.title)}</p>
            ${d.code ? `<p style="margin:0 0 14px 0;font:400 13px/1.4 ${sans};color:#3B4A42;">Use code <span style="display:inline-block;padding:4px 10px;border:1px dashed ${B};border-radius:6px;font:600 14px/1.4 'Courier New',monospace;color:${F};letter-spacing:.06em;">${esc(d.code)}</span></p>` : ""}
            <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${F};border-radius:999px;">
              <a href="${siteUrl(`/go/${d.id}`)}?src=email&${utm}" style="display:inline-block;padding:11px 22px;font:600 14px/1 ${sans};color:${P};text-decoration:none;">Get deal at ${esc(d.retailer.name)}</a>
            </td></tr></table>
            ${d.endsAt ? `<p style="margin:12px 0 0 0;font:400 12px/1.4 ${sans};color:#6B746F;">Ends ${formatDate(d.endsAt)}${d.verificationStatus === "VERIFIED" && d.verifiedAt ? ` · Verified ${formatDate(d.verifiedAt)}` : ""}</p>` : ""}
          </td></tr>
        </table>
      </td></tr>`).join("");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(p.title)}</title>
<style>@media (max-width:620px){.wrap{width:100%!important}.px{padding-left:20px!important;padding-right:20px!important}}</style></head>
<body style="margin:0;padding:0;background:${P};">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${esc(p.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${P};"><tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#F6F2EA;border-radius:14px;overflow:hidden;">
    <tr><td style="background:${F};padding:0;line-height:0;">
      <img src="${siteUrl("/brand/newsletter-header.jpg")}" width="600" alt="The Good Cart: The Weekly Cart newsletter" style="display:block;border:0;width:100%;max-width:600px;height:auto;color:${P};font:500 22px/1.3 ${serif};">
    </td></tr>
    <tr><td style="padding:32px 32px 8px 32px;" class="px">
      <p style="margin:0 0 8px 0;font:600 12px/1 ${sans};letter-spacing:.12em;text-transform:uppercase;color:${B};">${esc(p.title)}</p>
      <h1 style="margin:0 0 14px 0;font:500 30px/1.2 ${serif};color:${F};">Shop smarter. Find more. Save well.</h1>
      <p style="margin:0 0 22px 0;font:400 16px/1.6 ${sans};color:#3B4A42;">${esc(p.intro)}</p>
    </td></tr>
    ${rows || `<tr><td style="padding:0 32px 24px;font:400 15px ${sans};color:#3B4A42;">No deals selected yet.</td></tr>`}
    <tr><td style="padding:8px 32px 28px 32px;" class="px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border:1px solid ${F};border-radius:999px;">
        <a href="${siteUrl("/deals")}?${utm}" style="display:inline-block;padding:11px 22px;font:600 14px/1 ${sans};color:${F};text-decoration:none;">Browse all deals</a>
      </td></tr></table>
    </td></tr>
    <tr><td style="background:#E3DCCD;padding:22px 32px;font:400 12px/1.6 ${sans};color:#4C5A52;" class="px">
      <strong style="color:${F};">How we make money:</strong> The Good Cart may earn a commission when you buy through links in this email, at no extra cost to you. Purchases are completed on the retailer's website. Prices, codes and availability can change at any time; check final terms at checkout.
      Some links may be sponsored, and those are always labeled.
      <br><br><a href="${siteUrl("/affiliate-disclosure")}" style="color:${F};">Affiliate disclosure</a> · <a href="${siteUrl("/privacy")}" style="color:${F};">Privacy</a> · <a href="${siteUrl("/newsletter")}" style="color:${F};">Update preferences</a>
    </td></tr>
  </table>
</td></tr></table>
<!-- {$unsubscribe} is MailerLite's merge tag. MailerLite adds its standard footer (sender name and mailing address from the account) when the HTML doesn't include them. -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:0 16px 28px;font:400 12px/1.6 ${sans};color:#4C5A52;">You're getting this because you signed up at The Good Cart. <a href="{$unsubscribe}" style="color:${F};">Unsubscribe</a></td></tr></table>
</body></html>`;
}
