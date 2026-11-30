"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { slugify } from "@/lib/utils";
import { clearCategoryCache } from "@/lib/automation/categorize";
import { bool, fail, num, refresh, str } from "../../_lib";

export async function saveCategory(fd: FormData) {
  const user = await requireStaff("categories:write");
  const id = str(fd, "id");
  const back = id ? `/admin/categories/${id}` : "/admin/categories";
  const name = str(fd, "name");
  if (!name) fail(back, "Name is required.");
  const slug = slugify(str(fd, "slug") ?? name);
  const clash = await db.category.findUnique({ where: { slug }, select: { id: true } });
  if (clash && clash.id !== id) fail(back, `The slug “${slug}” is taken.`);
  const parentId = str(fd, "parentId");
  if (parentId && parentId === id) fail(back, "A category can’t be its own parent.");
  const data = {
    name, slug, parentId, shortName: str(fd, "shortName"), intro: str(fd, "intro"), description: str(fd, "description"), icon: str(fd, "icon"), color: str(fd, "color"),
    keywords: str(fd, "keywords"), interestTag: str(fd, "interestTag"), sortOrder: num(fd, "sortOrder") ?? 0, isActive: bool(fd, "isActive"), isFeatured: bool(fd, "isFeatured"),
    seoTitle: str(fd, "seoTitle"), seoDescription: str(fd, "seoDescription"), seasonalNote: str(fd, "seasonalNote"), bannerUrl: str(fd, "bannerUrl"), bannerAlt: str(fd, "bannerAlt"),
  };
  const c = id ? await db.category.update({ where: { id }, data }) : await db.category.create({ data });
  clearCategoryCache();
  await logActivity(user, id ? "category.update" : "category.create", `${id ? "Edited" : "Created"} category "${c.name}"`, { entityType: "Category", entityId: c.id });
  refresh("/categories", "/admin/categories");
  redirect(`/admin/categories/${c.id}?saved=1`);
}

export async function saveSeasonal(fd: FormData) {
  const user = await requireStaff("content:write");
  const id = str(fd, "id");
  const name = str(fd, "name");
  if (!name) fail("/admin/seasonal", "Name is required.");
  const d = (k: string, end = false) => { const v = str(fd, k); return v ? new Date(`${v}T${end ? "23:59:59" : "00:00:00"}Z`) : null; };
  const data = { name, slug: slugify(str(fd, "slug") ?? name), intro: str(fd, "intro"), startsAt: d("startsAt"), endsAt: d("endsAt", true), isActive: bool(fd, "isActive"), seoTitle: str(fd, "seoTitle"), seoDescription: str(fd, "seoDescription"), bannerUrl: str(fd, "bannerUrl"), bannerAlt: str(fd, "bannerAlt") };
  try {
    if (id) await db.seasonalEvent.update({ where: { id }, data }); else await db.seasonalEvent.create({ data });
  } catch { fail("/admin/seasonal", `The slug “${data.slug}” is taken.`); }
  await logActivity(user, "seasonal.save", `Saved seasonal event "${name}"`, { entityType: "SeasonalEvent" });
  refresh("/seasonal", "/admin/seasonal");
  redirect("/admin/seasonal?saved=1");
}
