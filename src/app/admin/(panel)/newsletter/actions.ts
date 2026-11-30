"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity, resolveAlertByKey } from "@/lib/log";
import { parseJson } from "@/lib/json";
import { getSetting } from "@/lib/settings";
import { NEWSLETTERS } from "@/lib/constants";
import { prepareCampaign, renderCampaignHtml, type NewsletterType } from "@/lib/email/newsletter";
import { campaignStats, createDraftCampaign, mlIsConnected, mlSettings, scheduleCampaign } from "@/lib/email/mailerlite";
import { bool, date, fail, refresh, str } from "../../_lib";

const back = (id: string) => `/admin/newsletter/${id}`;
const done = (id: string, m: string) => redirect(`${back(id)}?msg=${encodeURIComponent(m)}`);

export async function prepareNow(fd: FormData) {
  const user = await requireStaff("newsletter:edit");
  const type = str(fd, "type") as NewsletterType;
  if (!(type in NEWSLETTERS)) fail("/admin/newsletter", "Pick a newsletter.");
  const c = await prepareCampaign(type, { segment: str(fd, "segment"), preparedBy: user.id });
  redirect(back(c.id));
}

export async function saveCampaign(fd: FormData) {
  const user = await requireStaff("newsletter:edit");
  const id = str(fd, "id")!;
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  if (["SENT", "SCHEDULED"].includes(c.status)) fail(back(id), "This campaign is already scheduled or sent. Edit it in MailerLite.");
  const refs = (str(fd, "deals") ?? "").split(/[\s,]+/).filter(Boolean);
  const found = await db.deal.findMany({ where: { OR: [{ id: { in: refs } }, { slug: { in: refs } }] }, select: { id: true, slug: true } });
  const dealIds = refs.map((r) => found.find((d) => d.id === r || d.slug === r)?.id).filter(Boolean);
  // Any edit after approval sends it back for approval, so what's approved is what goes out.
  await db.newsletterCampaign.update({ where: { id }, data: { subject: str(fd, "subject") ?? c.subject, preheader: str(fd, "preheader"), intro: str(fd, "intro"), dealIds: JSON.stringify(dealIds), status: c.status === "APPROVED" ? "PENDING_APPROVAL" : c.status === "DRAFT" && dealIds.length ? "PENDING_APPROVAL" : c.status, approvedAt: null, approvedById: null } });
  await db.newsletterCampaign.update({ where: { id }, data: { html: await renderCampaignHtml(id) } });
  await logActivity(user, "newsletter.edit", `Edited ${c.name}`, { entityType: "NewsletterCampaign", entityId: id });
  done(id, `Saved. ${dealIds.length} deals${refs.length !== dealIds.length ? ` (${refs.length - dealIds.length} not found)` : ""}.`);
}

export async function decide(fd: FormData) {
  const user = await requireStaff("newsletter:approve");
  const id = str(fd, "id")!;
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  if (str(fd, "decision") === "reject") {
    await db.newsletterCampaign.update({ where: { id }, data: { status: "REJECTED", rejectedReason: str(fd, "reason") } });
    await logActivity(user, "newsletter.reject", `Rejected ${c.name}`, { entityType: "NewsletterCampaign", entityId: id });
  } else {
    if (!parseJson<string[]>(c.dealIds, []).length) fail(back(id), "Add at least one deal before approving.");
    // Re-render so the approved HTML reflects deals that are still live right now.
    await db.newsletterCampaign.update({ where: { id }, data: { status: "APPROVED", approvedAt: new Date(), approvedById: user.id, html: await renderCampaignHtml(id) } });
    await logActivity(user, "newsletter.approve", `Approved ${c.name}`, { entityType: "NewsletterCampaign", entityId: id });
  }
  await resolveAlertByKey(`newsletter:${id}`);
  refresh("/admin/newsletter");
  done(id, str(fd, "decision") === "reject" ? "Rejected." : "Approved. Next: create it as a draft in MailerLite.");
}

export async function pushDraft(fd: FormData) {
  const user = await requireStaff("newsletter:approve");
  const id = str(fd, "id")!;
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  if (c.status !== "APPROVED") fail(back(id), "Approve the campaign first.");
  if (!(await mlIsConnected())) fail(back(id), "Connect MailerLite in Integrations first.");
  const s = await mlSettings();
  const groupId = s.groupIds?.[c.type];
  if (!groupId) fail(back(id), "Set MAILERLITE_GROUP_ID or run “Set up groups” in Integrations → MailerLite first.");
  let r;
  try { r = await createDraftCampaign({ name: c.name, subject: c.subject, html: c.html ?? (await renderCampaignHtml(id)), groupIds: [groupId] }); }
  catch (e) { fail(back(id), `MailerLite rejected the draft: ${e instanceof Error ? e.message : String(e)}`); }
  await db.newsletterCampaign.update({ where: { id }, data: { espCampaignId: r.campaignId } });
  await logActivity(user, "newsletter.esp_draft", `Created ${c.name} as a draft in MailerLite (not scheduled)`, { entityType: "NewsletterCampaign", entityId: id });
  done(id, r.htmlIncluded
    ? "Draft created in MailerLite with the approved design. It has not been scheduled or sent."
    : "Draft created in MailerLite with the subject, sender and group. Your MailerLite plan doesn't accept custom HTML, so build the body in MailerLite's editor using the preview here. It has not been scheduled or sent.");
}

export async function schedule(fd: FormData) {
  const user = await requireStaff("newsletter:approve");
  const id = str(fd, "id")!;
  // Sending requires an explicit owner-level authorization setting, an approved campaign and a typed confirmation.
  if ((await getSetting("newsletter.allowScheduling")) !== "true") fail(back(id), "Scheduling is turned off. The owner can allow it in Settings → Email sending.");
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  if (c.status !== "APPROVED" || !c.espCampaignId) fail(back(id), "Approve the campaign and create the MailerLite draft first.");
  const when = date(fd, "when");
  if (!when || when.getTime() < Date.now() + 10 * 60_000) fail(back(id), "Pick a time at least 10 minutes from now.");
  if (!bool(fd, "confirm")) fail(back(id), "Tick the confirmation to schedule a real send.");
  try { await scheduleCampaign(c.espCampaignId, when); } catch (e) { fail(back(id), `Scheduling failed: ${e instanceof Error ? e.message : String(e)}`); }
  await db.newsletterCampaign.update({ where: { id }, data: { status: "SCHEDULED", scheduledFor: when } });
  await logActivity(user, "newsletter.schedule", `Scheduled ${c.name} for ${when.toISOString()}`, { entityType: "NewsletterCampaign", entityId: id });
  done(id, `Scheduled for ${when.toLocaleString()}.`);
}

export async function refreshStats(fd: FormData) {
  await requireStaff("newsletter:edit");
  const id = str(fd, "id")!;
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  if (!c.espCampaignId) fail(back(id), "No MailerLite campaign yet.");
  try {
    const st = await campaignStats(c.espCampaignId);
    await db.newsletterCampaign.update({ where: { id }, data: { sends: st.sends, opens: st.opens, clicks: st.clicks, unsubscribes: st.unsubscribes, metricsAt: new Date(), ...(st.sends ? { status: "SENT", sentAt: c.sentAt ?? new Date() } : {}) } });
  } catch (e) { fail(back(id), `Couldn’t load stats: ${e instanceof Error ? e.message : String(e)}`); }
  done(id, "Stats updated from MailerLite.");
}

export async function setSubscriberStatus(fd: FormData) {
  const user = await requireStaff("newsletter:approve");
  const id = str(fd, "id")!;
  const status = str(fd, "status") === "SUPPRESSED" ? "SUPPRESSED" : "UNSUBSCRIBED";
  const s = await db.subscriber.update({ where: { id }, data: { status, unsubscribedAt: new Date() } });
  await logActivity(user, "subscriber.status", `Set ${s.email.replace(/^(.).*@/, "$1***@")} to ${status.toLowerCase()}`, { entityType: "Subscriber", entityId: id });
  refresh("/admin/newsletter/subscribers");
}
