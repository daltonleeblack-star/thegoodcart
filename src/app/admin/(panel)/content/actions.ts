"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { slugify } from "@/lib/utils";
import { generateArticleDraft } from "@/lib/ai/draft";
import { bool, fail, refresh, str } from "../../_lib";

async function uniqueSlug(base: string, exceptId?: string) {
  const root = slugify(base) || "guide";
  for (let i = 0; i < 50; i++) { const slug = i ? `${root}-${i + 1}` : root; const hit = await db.article.findUnique({ where: { slug }, select: { id: true } }); if (!hit || hit.id === exceptId) return slug; }
  return `${root}-${Date.now().toString(36)}`;
}

export async function saveArticle(fd: FormData) {
  const id = str(fd, "id");
  const back = id ? `/admin/content/${id}` : "/admin/content/new";
  const status = str(fd, "status") ?? "DRAFT";
  const user = await requireStaff(status === "PUBLISHED" ? "content:publish" : "content:write");
  const title = str(fd, "title"); const body = str(fd, "body");
  if (!title || !body) fail(back, "Title and body are required.");
  const before = id ? await db.article.findUniqueOrThrow({ where: { id } }) : null;
  const reviewed = bool(fd, "reviewed");
  // AI drafts need an explicit human review sign-off before they can go live.
  if (status === "PUBLISHED" && before?.aiGenerated && !before.reviewedAt && !reviewed) fail(back, "This is an AI draft. Tick “I reviewed and fact-checked this” before publishing.");
  const data = {
    title, body, slug: await uniqueSlug(str(fd, "slug") ?? title, id ?? undefined), excerpt: str(fd, "excerpt"), type: str(fd, "type") ?? "GUIDE", status,
    categoryId: str(fd, "categoryId"), seasonalTag: str(fd, "seasonalTag"), heroImageUrl: str(fd, "heroImageUrl"), heroImageAlt: str(fd, "heroImageAlt"), author: str(fd, "author") ?? "The Good Cart Editors",
    seoTitle: str(fd, "seoTitle"), seoDescription: str(fd, "seoDescription"), noindex: bool(fd, "noindex"),
    ...(reviewed ? { reviewedAt: new Date(), reviewedById: user.id } : {}),
    ...(status === "PUBLISHED" && !before?.publishedAt ? { publishedAt: new Date() } : {}),
  };
  const a = id ? await db.article.update({ where: { id }, data }) : await db.article.create({ data });
  const retailerIds = fd.getAll("retailerIds").map(String).filter(Boolean);
  await db.articleRetailer.deleteMany({ where: { articleId: a.id } });
  for (const r of retailerIds) await db.articleRetailer.create({ data: { articleId: a.id, retailerId: r } });
  await logActivity(user, id ? "article.update" : "article.create", `${id ? "Edited" : "Created"} "${a.title}" (${a.status.toLowerCase()})`, { entityType: "Article", entityId: a.id });
  refresh("/guides", `/guides/${a.slug}`, "/admin/content");
  redirect(`/admin/content/${a.id}?saved=1`);
}

export async function createAiDraft(fd: FormData) {
  const user = await requireStaff("content:write");
  const topic = str(fd, "topic");
  if (!topic) fail("/admin/content/new", "Give the draft a topic.");
  let draft;
  try { draft = await generateArticleDraft({ topic, categoryId: str(fd, "categoryId"), notes: str(fd, "notes") }); }
  catch (e) { fail("/admin/content/new", e instanceof Error ? e.message : "The AI draft failed."); }
  const a = await db.article.create({ data: { ...draft, slug: await uniqueSlug(draft.title), status: "IN_REVIEW", aiGenerated: true, categoryId: str(fd, "categoryId"), type: str(fd, "type") ?? "GUIDE" } });
  await logActivity(user, "article.ai_draft", `Generated AI draft "${a.title}" for review`, { entityType: "Article", entityId: a.id });
  redirect(`/admin/content/${a.id}?saved=1`);
}

export async function deleteArticle(fd: FormData) {
  const user = await requireStaff("content:publish");
  const id = str(fd, "id")!;
  if (str(fd, "confirm") !== "DELETE") fail(`/admin/content/${id}`, "Type DELETE to confirm, or set the status to Archived instead.");
  const before = await db.article.delete({ where: { id } });
  await logActivity(user, "article.delete", `Deleted "${before.title}"`, { entityType: "Article", entityId: id, details: before });
  refresh("/guides");
  redirect("/admin/content");
}
