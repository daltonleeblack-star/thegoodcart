import type { Article } from "@prisma/client";
import { db } from "@/lib/db";
import { ARTICLE_TYPES } from "@/lib/constants";
import { Area, Check, Pick, Text } from "../../_ui";
import { saveArticle } from "./actions";

export async function ArticleForm({ a, retailerIds = [] }: { a?: Article | null; retailerIds?: string[] }) {
  const [cats, seasons, retailers] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.seasonalEvent.findMany({ select: { slug: true, name: true } }),
    db.retailer.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const chosen = new Set(retailerIds);
  const needsReview = a?.aiGenerated && !a.reviewedAt;
  return (
    <form action={saveArticle} className="stack">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="card">
        <Text name="title" label="Title" required value={a?.title} />
        <Text name="excerpt" label="Summary" value={a?.excerpt} hint="Shown on cards and as the default meta description." />
        <Area name="body" label="Body (Markdown)" required value={a?.body} rows={22} hint="## for headings, - for lists, **bold**, [links](https://…). Link deals with /deal/slug." />
      </div>
      <div className="card">
        <div className="form-grid">
          <Pick name="type" label="Type" value={a?.type ?? "GUIDE"} options={Object.entries(ARTICLE_TYPES)} />
          <Pick name="status" label="Status" value={a?.status ?? "DRAFT"} options={[["DRAFT", "Draft"], ["IN_REVIEW", "In review"], ["PUBLISHED", "Published"], ["ARCHIVED", "Archived"]]} />
          <Pick name="categoryId" label="Category" value={a?.categoryId} empty="None" options={cats.map((c) => [c.id, c.name])} />
          <Pick name="seasonalTag" label="Seasonal event" value={a?.seasonalTag} empty="None" options={seasons.map((s) => [s.slug, s.name])} />
          <Text name="author" label="Byline" value={a?.author ?? "The Good Cart Editors"} />
          <Text name="slug" label="Slug" value={a?.slug} />
          <Text name="heroImageUrl" label="Hero image URL" value={a?.heroImageUrl} />
          <Text name="heroImageAlt" label="Hero image alt text" value={a?.heroImageAlt} />
          <Text name="seoTitle" label="SEO title" value={a?.seoTitle} />
          <Text name="seoDescription" label="SEO description" value={a?.seoDescription} />
        </div>
        <details className="field"><summary className="label">Featured retailers ({chosen.size})</summary><div className="checks mt-1">{retailers.map((r) => <label key={r.id} className="check"><input type="checkbox" name="retailerIds" value={r.id} defaultChecked={chosen.has(r.id)} /> {r.name}</label>)}</div></details>
        <div className="checks"><Check name="noindex" label="Hide from search engines (noindex)" checked={a?.noindex} /></div>
        {a?.aiGenerated && (
          <div className={`notice ${needsReview ? "" : "ok"}`}>
            {needsReview ? <><strong>AI draft.</strong> Check every claim, price and store name against the source before publishing. Remove anything you can’t confirm.</> : <>AI-assisted draft, reviewed {a.reviewedAt?.toLocaleDateString()}.</>}
            {needsReview && <div className="mt-1"><Check name="reviewed" label="I reviewed and fact-checked this article" /></div>}
          </div>
        )}
        <div className="form-actions"><button className="btn btn-primary">{a ? "Save" : "Create"}</button></div>
      </div>
    </form>
  );
}
