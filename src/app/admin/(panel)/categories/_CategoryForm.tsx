import type { Category } from "@prisma/client";
import { db } from "@/lib/db";
import { INTERESTS } from "@/lib/constants";
import { Area, Check, Pick, Text } from "../../_ui";
import { saveCategory } from "./actions";

export async function CategoryForm({ c }: { c?: Category | null }) {
  const parents = await db.category.findMany({ where: { parentId: null, ...(c ? { id: { not: c.id } } : {}) }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
  return (
    <form action={saveCategory} className="card">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="form-grid">
        <Text name="name" label="Name" required value={c?.name} />
        <Text name="slug" label="Slug" value={c?.slug} />
        <Pick name="parentId" label="Parent" value={c?.parentId} empty="Top level" options={parents.map((p) => [p.id, p.name])} />
        <Text name="shortName" label="Short name (nav)" value={c?.shortName} />
        <Text name="icon" label="Icon key" value={c?.icon} hint="Matches the icon set, e.g. home, shirt, sparkle." />
        <Text name="color" label="Accent color" value={c?.color} />
        <Pick name="interestTag" label="Newsletter interest" value={c?.interestTag} empty="None" options={INTERESTS.map((i) => [i, i])} />
        <Text name="sortOrder" label="Sort order" type="number" value={c?.sortOrder ?? 0} />
      </div>
      <Area name="keywords" label="Auto-categorization keywords" value={c?.keywords} rows={2} hint="Comma-separated. Imported deals matching these words land here unless an editor locked a category." />
      <Area name="intro" label="Intro" value={c?.intro} rows={2} />
      <Area name="description" label="Long description" value={c?.description} rows={4} />
      <Text name="seasonalNote" label="Seasonal note" value={c?.seasonalNote} />
      <div className="form-grid"><Text name="bannerUrl" label="Banner image URL" value={c?.bannerUrl} hint="Wide 8:3 photo shown under the heading, e.g. /images/site/category-fashion.webp. Subcategories inherit their parent's banner." /><Text name="bannerAlt" label="Banner alt text" value={c?.bannerAlt} /></div>
      <div className="form-grid"><Text name="seoTitle" label="SEO title" value={c?.seoTitle} /><Text name="seoDescription" label="SEO description" value={c?.seoDescription} /></div>
      <div className="checks"><Check name="isActive" label="Active" checked={c ? c.isActive : true} /><Check name="isFeatured" label="Featured" checked={c?.isFeatured} /></div>
      <button className="btn btn-primary">{c ? "Save category" : "Create category"}</button>
    </form>
  );
}
