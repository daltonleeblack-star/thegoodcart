"use server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { isValidHttpUrl, slugify } from "@/lib/utils";
import { createId } from "@/lib/id";
import { bool, fail, num, refresh, str } from "../../_lib";

const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };

async function saveLogo(file: File | null) {
  if (!file || !file.size) return null;
  const ext = LOGO_TYPES[file.type];
  if (!ext) throw new Error("Logo must be PNG, JPG, WebP or SVG.");
  if (file.size > 1_000_000) throw new Error("Logo must be under 1 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (ext === "svg" && /<script|on\w+=|javascript:/i.test(buf.toString("utf8"))) throw new Error("That SVG contains scripts and can’t be used.");
  const dir = path.join(process.cwd(), "public", "uploads", "logos");
  await mkdir(dir, { recursive: true });
  const name = `${createId()}.${ext}`;
  await writeFile(path.join(dir, name), buf);
  return `/uploads/logos/${name}`;
}

export async function saveRetailer(fd: FormData) {
  const user = await requireStaff("retailers:write");
  const id = str(fd, "id");
  const back = id ? `/admin/retailers/${id}` : "/admin/retailers/new";
  const name = str(fd, "name");
  if (!name) fail(back, "Name is required.");
  const websiteUrl = str(fd, "websiteUrl");
  if (websiteUrl && !isValidHttpUrl(websiteUrl)) fail(back, "Website must be a full http(s) URL.");
  let logoUrl = str(fd, "logoUrl");
  try { logoUrl = (await saveLogo(fd.get("logo") as File | null)) ?? logoUrl; } catch (e) { fail(back, (e as Error).message); }
  const slug = slugify(str(fd, "slug") ?? name) || "store";
  const clash = await db.retailer.findUnique({ where: { slug }, select: { id: true } });
  if (clash && clash.id !== id) fail(back, `Another retailer already uses /retailers/${slug}.`);
  const data = {
    name, slug, websiteUrl, logoUrl, brandColor: str(fd, "brandColor"), description: str(fd, "description"), termsSummary: str(fd, "termsSummary"),
    isFeatured: bool(fd, "isFeatured"), isActive: bool(fd, "isActive"), isSponsored: bool(fd, "isSponsored"), seoTitle: str(fd, "seoTitle"), seoDescription: str(fd, "seoDescription"),
  };
  const catIds = fd.getAll("categoryIds").map(String).filter(Boolean);
  const primary = str(fd, "primaryCategoryId") ?? catIds[0] ?? null;
  const r = id ? await db.retailer.update({ where: { id }, data }) : await db.retailer.create({ data });
  await db.retailerCategory.deleteMany({ where: { retailerId: r.id } });
  for (const c of new Set([...(primary ? [primary] : []), ...catIds])) await db.retailerCategory.create({ data: { retailerId: r.id, categoryId: c, isPrimary: c === primary } });
  await logActivity(user, id ? "retailer.update" : "retailer.create", `${id ? "Edited" : "Created"} retailer "${r.name}"`, { entityType: "Retailer", entityId: r.id });
  refresh("/retailers", `/retailers/${r.slug}`, "/admin/retailers");
  redirect(`/admin/retailers/${r.id}?saved=1`);
}

export async function saveProgram(fd: FormData) {
  const user = await requireStaff("retailers:write");
  const retailerId = str(fd, "retailerId")!;
  const back = `/admin/retailers/${retailerId}`;
  const id = str(fd, "programId");
  const integrationId = str(fd, "integrationId");
  if (!integrationId) fail(back, "Pick the network for this program.");
  const tpl = str(fd, "trackingUrlTemplate");
  if (tpl && !isValidHttpUrl(tpl.replace(/\{[a-z]+\}/g, "x"))) fail(back, "Tracking template must be a full URL. Placeholders {url}, {subid} and {clickid} are allowed.");
  const isPrimary = bool(fd, "isPrimary");
  if (isPrimary) await db.affiliateProgram.updateMany({ where: { retailerId }, data: { isPrimary: false } });
  const data = {
    retailerId, integrationId, advertiserId: str(fd, "advertiserId"), networkAccountId: str(fd, "networkAccountId"), programStatus: str(fd, "programStatus") ?? "PENDING",
    commissionStructure: str(fd, "commissionStructure"), commissionRateBps: num(fd, "commissionRateBps"), trackingUrlTemplate: tpl, deepLinkEnabled: bool(fd, "deepLinkEnabled"), isPrimary,
  };
  try {
    if (id) await db.affiliateProgram.update({ where: { id }, data }); else await db.affiliateProgram.create({ data });
  } catch { fail(back, "That network already has a program with this advertiser ID."); }
  await logActivity(user, id ? "program.update" : "program.create", `${id ? "Updated" : "Added"} affiliate program for retailer`, { entityType: "Retailer", entityId: retailerId, details: { ...data } });
  refresh(`/admin/retailers/${retailerId}`);
  redirect(`${back}?saved=1#programs`);
}

export async function removeProgram(fd: FormData) {
  const user = await requireStaff("retailers:write");
  const id = str(fd, "programId")!;
  const p = await db.affiliateProgram.findUniqueOrThrow({ where: { id }, include: { _count: { select: { deals: true } } } });
  if (p._count.deals) fail(`/admin/retailers/${p.retailerId}`, `This program is linked to ${p._count.deals} deal(s). Set it to Ended instead, so their history stays intact.`);
  await db.affiliateProgram.delete({ where: { id } });
  await logActivity(user, "program.delete", "Removed an affiliate program", { entityType: "Retailer", entityId: p.retailerId, details: p });
  redirect(`/admin/retailers/${p.retailerId}?saved=1#programs`);
}
