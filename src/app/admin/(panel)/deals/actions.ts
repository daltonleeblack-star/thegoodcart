"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { computeScore } from "@/lib/deals";
import { fingerprint } from "@/lib/automation/normalize";
import { checkQuality } from "@/lib/automation/quality";
import { categorize } from "@/lib/automation/categorize";
import { parseJson } from "@/lib/json";
import { slugify } from "@/lib/utils";
import { bool, date, fail, num, refresh, str } from "../../_lib";

async function uniqueSlug(base: string, exceptId?: string) {
  const root = slugify(base) || "deal";
  for (let i = 0; i < 100; i++) {
    const slug = i ? `${root}-${i + 1}` : root;
    const hit = await db.deal.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === exceptId) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export async function saveDeal(fd: FormData) {
  const user = await requireStaff("deals:write");
  const id = str(fd, "id");
  const retailerId = str(fd, "retailerId");
  const title = str(fd, "title");
  if (!retailerId || !title) fail(id ? `/admin/deals/${id}` : "/admin/deals/new", "Retailer and title are required.");
  const retailer = await db.retailer.findUniqueOrThrow({ where: { id: retailerId }, include: { categories: true } });
  const code = str(fd, "code");
  const endsAt = date(fd, "endsAt");
  const startsAt = date(fd, "startsAt");
  const publishAt = date(fd, "publishAt");
  let categoryId = str(fd, "categoryId");
  const categoryLocked = !!categoryId;
  if (!categoryId) categoryId = (await categorize({ title, description: str(fd, "description"), retailerPrimaryCategoryId: retailer.categories.find((c) => c.isPrimary)?.categoryId }))?.categoryId ?? null;
  const requested = str(fd, "status") ?? "DRAFT";
  const status = requested === "PUBLISHED" && publishAt && publishAt > new Date() ? "SCHEDULED" : requested;
  const data = {
    retailerId, title, categoryId, categoryLocked, code, description: str(fd, "description"), offerType: str(fd, "offerType") ?? (code ? "CODE" : "SALE"),
    isAutomatic: bool(fd, "isAutomatic"), freeShipping: bool(fd, "freeShipping"), discountPercent: num(fd, "discountPercent"), discountAmount: num(fd, "discountAmount"),
    discountText: str(fd, "discountText"), minimumPurchase: num(fd, "minimumPurchase"), terms: str(fd, "terms"), startsAt, endsAt, publishAt, status,
    trackingUrl: str(fd, "trackingUrl"), originalUrl: str(fd, "originalUrl"), affiliateProgramId: str(fd, "affiliateProgramId"),
    isFeatured: bool(fd, "isFeatured"), isExclusive: bool(fd, "isExclusive"), isEditorsPick: bool(fd, "isEditorsPick"), isClearance: bool(fd, "isClearance"),
    isSponsored: bool(fd, "isSponsored"), sponsorLabel: bool(fd, "isSponsored") ? str(fd, "sponsorLabel") ?? "Sponsored" : null,
    seasonalTag: str(fd, "seasonalTag"), productName: str(fd, "productName"), productPrice: num(fd, "productPrice"), productSalePrice: num(fd, "productSalePrice"), productImageUrl: str(fd, "productImageUrl"),
  };
  const program = data.affiliateProgramId ? await db.affiliateProgram.findUnique({ where: { id: data.affiliateProgramId } }) : null;
  const flags = checkQuality({ ...data, hasProgramTemplate: !!program?.trackingUrlTemplate });
  if (id) {
    const before = await db.deal.findUniqueOrThrow({ where: { id } });
    // Changing the code resets verification: a verified label must match what shoppers see.
    const codeChanged = (before.code ?? null) !== (code ?? null);
    const deal = await db.deal.update({
      where: { id },
      data: { ...data, slug: await uniqueSlug(str(fd, "slug") ?? `${retailer.name} ${title}`, id), flags: JSON.stringify(flags), integrationId: program?.integrationId ?? before.integrationId, ...(codeChanged && before.verificationStatus === "VERIFIED" ? { verificationStatus: "UNVERIFIED", verifiedAt: null, verifiedBy: null } : {}), score: computeScore({ ...before, ...data }) },
    });
    await logActivity(user, "deal.update", `Edited "${deal.title}"`, { entityType: "Deal", entityId: id, details: { before: { status: before.status, code: before.code, endsAt: before.endsAt, title: before.title } } });
    refresh("/admin/deals", `/deal/${deal.slug}`);
    redirect(`/admin/deals/${id}?saved=1`);
  }
  const deal = await db.deal.create({
    data: { ...data, slug: await uniqueSlug(`${retailer.name} ${title}`), fingerprint: `${fingerprint(retailerId, { code, title, endsAt })}-${Date.now().toString(36)}`, flags: JSON.stringify(flags), source: "MANUAL", createdById: user.id, integrationId: program?.integrationId ?? null, score: computeScore({ ...data, verificationStatus: "UNVERIFIED", clickCount: 0, copyCount: 0, workedYes: 0, workedNo: 0, expiredReports: 0, createdAt: new Date() }) },
  });
  await logActivity(user, "deal.create", `Created "${deal.title}"`, { entityType: "Deal", entityId: deal.id });
  refresh("/admin/deals");
  redirect(`/admin/deals/${deal.id}?saved=1`);
}

export async function bulkDeals(fd: FormData) {
  const user = await requireStaff("deals:write");
  const ids = fd.getAll("ids").map(String);
  const action = str(fd, "bulk");
  if (!ids.length || !action) return;
  const map: Record<string, object> = {
    publish: { status: "PUBLISHED" }, reject: { status: "REJECTED" }, draft: { status: "DRAFT" }, archive: { status: "ARCHIVED" },
    feature: { isFeatured: true }, unfeature: { isFeatured: false }, pick: { isEditorsPick: true }, unpick: { isEditorsPick: false },
  };
  if (!map[action]) return;
  // Publishing never resurrects an ended deal.
  const where = action === "publish" ? { id: { in: ids }, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] } : { id: { in: ids } };
  const r = await db.deal.updateMany({ where, data: map[action] });
  await logActivity(user, `deal.bulk.${action}`, `Bulk ${action} on ${r.count} deal(s)`, { details: { ids } });
  refresh("/admin/deals");
}

export async function setVerification(fd: FormData) {
  const user = await requireStaff("deals:verify");
  const id = str(fd, "id")!;
  const result = str(fd, "result"); // VERIFIED | FAILED | UNVERIFIED
  if (!result || !["VERIFIED", "FAILED", "UNVERIFIED"].includes(result)) return;
  const note = str(fd, "note");
  if (result === "VERIFIED" && !bool(fd, "confirm")) fail(`/admin/deals/${id}`, "Confirm that you personally tested this offer before marking it verified.");
  const deal = await db.deal.update({ where: { id }, data: { verificationStatus: result, verifiedAt: result === "UNVERIFIED" ? null : new Date(), verifiedBy: result === "UNVERIFIED" ? null : user.email, verificationNote: note } });
  await logActivity(user, "deal.verify", `Marked "${deal.title}" ${result.toLowerCase()}${note ? `: ${note}` : ""}`, { entityType: "Deal", entityId: id });
  refresh("/admin/deals", `/deal/${deal.slug}`);
  redirect(`/admin/deals/${id}?saved=1`);
}

export async function resolvePendingUpdate(fd: FormData) {
  const user = await requireStaff("deals:write");
  const id = str(fd, "id")!;
  const apply = str(fd, "decision") === "apply";
  const deal = await db.deal.findUniqueOrThrow({ where: { id } });
  const changes = parseJson<Record<string, { to: unknown }>>(deal.pendingUpdate, {});
  const data: Record<string, unknown> = {};
  if (apply) for (const [k, v] of Object.entries(changes)) data[k] = ["startsAt", "endsAt"].includes(k) && v.to ? new Date(v.to as string) : v.to;
  if (apply && "code" in changes) Object.assign(data, { verificationStatus: "UNVERIFIED", verifiedAt: null });
  const flags = parseJson<string[]>(deal.flags, []).filter((f) => f !== "pending-update");
  await db.deal.update({ where: { id }, data: { ...data, pendingUpdate: null, flags: JSON.stringify(flags) } });
  await logActivity(user, apply ? "deal.update.apply" : "deal.update.discard", `${apply ? "Applied" : "Discarded"} imported changes to "${deal.title}"`, { entityType: "Deal", entityId: id, details: changes });
  refresh("/admin/deals");
  redirect(`/admin/deals/${id}?saved=1`);
}

export async function deleteDeal(fd: FormData) {
  const user = await requireStaff("deals:write");
  const id = str(fd, "id")!;
  if (str(fd, "confirm") !== "DELETE") fail(`/admin/deals/${id}`, 'Type DELETE to confirm. Tip: archiving hides a deal without deleting it.');
  const before = await db.deal.findUniqueOrThrow({ where: { id } });
  await db.deal.delete({ where: { id } });
  await logActivity(user, "deal.delete", `Deleted "${before.title}"`, { entityType: "Deal", entityId: id, details: before });
  refresh("/admin/deals");
  redirect("/admin/deals?deleted=1");
}
