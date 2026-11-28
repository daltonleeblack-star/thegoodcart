"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { slugify } from "@/lib/utils";
import { fail, refresh, str } from "../../_lib";

export async function setFeedbackStatus(fd: FormData) {
  const user = await requireStaff("deals:write");
  const id = str(fd, "id")!; const status = str(fd, "status") === "DISMISSED" ? "DISMISSED" : "REVIEWED";
  await db.dealFeedback.update({ where: { id }, data: { status } });
  await logActivity(user, "feedback.review", `Marked feedback ${status.toLowerCase()}`, { entityType: "DealFeedback", entityId: id });
  refresh("/admin/feedback");
}

export async function expireFromFeedback(fd: FormData) {
  const user = await requireStaff("deals:write");
  const dealId = str(fd, "dealId")!;
  const d = await db.deal.update({ where: { id: dealId }, data: { status: "EXPIRED" } });
  await db.dealFeedback.updateMany({ where: { dealId, status: "NEW" }, data: { status: "REVIEWED" } });
  await logActivity(user, "deal.expire", `Expired "${d.title}" after shopper reports`, { entityType: "Deal", entityId: dealId });
  refresh("/admin/feedback", `/deal/${d.slug}`);
}

export async function reviewSubmission(fd: FormData) {
  const user = await requireStaff("deals:write");
  const id = str(fd, "id")!;
  const s = await db.dealSubmission.findUniqueOrThrow({ where: { id } });
  if (str(fd, "decision") === "reject") {
    await db.dealSubmission.update({ where: { id }, data: { status: "REJECTED", reviewNote: str(fd, "note") } });
    await logActivity(user, "submission.reject", `Rejected submission for ${s.retailerName}`);
    redirect("/admin/feedback?saved=1");
  }
  const retailer = await db.retailer.findFirst({ where: { OR: [{ slug: slugify(s.retailerName) }, { name: s.retailerName }] } });
  if (!retailer) fail("/admin/feedback", `No retailer named “${s.retailerName}”. Add it under Retailers first, then convert this submission.`);
  const title = s.description.slice(0, 90);
  // Shopper-submitted codes are drafts until an editor checks them. Never auto-published, never verified.
  const deal = await db.deal.create({
    data: {
      retailerId: retailer.id, title, description: s.description, code: s.code, offerType: s.code ? "CODE" : "SALE", originalUrl: s.url, status: "DRAFT", source: "SUBMISSION", sourceDetail: "Shopper submission",
      slug: `${slugify(`${retailer.name} ${title}`)}-${Date.now().toString(36)}`, fingerprint: `submission-${s.id}`, createdById: user.id,
      terms: s.expiresOn ? `Submitter said it expires ${s.expiresOn}.` : null,
    },
  });
  await db.dealSubmission.update({ where: { id }, data: { status: "ACCEPTED", reviewNote: `Converted to draft deal ${deal.id}` } });
  await logActivity(user, "submission.accept", `Converted a shopper submission into a draft for ${retailer.name}`, { entityType: "Deal", entityId: deal.id });
  redirect(`/admin/deals/${deal.id}?saved=1`);
}

export async function closeMessage(fd: FormData) {
  await requireStaff("deals:write");
  await db.contactMessage.update({ where: { id: str(fd, "id")! }, data: { status: "HANDLED" } });
  refresh("/admin/feedback");
}
