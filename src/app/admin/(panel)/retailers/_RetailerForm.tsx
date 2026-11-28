import type { Retailer, RetailerCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { Area, Check, Pick, Text } from "../../_ui";
import { saveRetailer } from "./actions";

export async function RetailerForm({ r }: { r?: (Retailer & { categories: RetailerCategory[] }) | null }) {
  const cats = await db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
  const chosen = new Set(r?.categories.map((c) => c.categoryId));
  const primary = r?.categories.find((c) => c.isPrimary)?.categoryId;
  return (
    <form action={saveRetailer} className="card" encType="multipart/form-data">
      {r && <input type="hidden" name="id" value={r.id} />}
      <div className="form-grid">
        <Text name="name" label="Store name" required value={r?.name} />
        <Text name="slug" label="URL slug" value={r?.slug} hint="Leave blank to generate from the name." />
        <Text name="websiteUrl" label="Website" value={r?.websiteUrl} placeholder="https://" />
        <Text name="brandColor" label="Monogram color (optional)" value={r?.brandColor} placeholder="#2E4A3D" />
      </div>
      <div className="form-grid">
        <div className="field"><label className="label" htmlFor="f-logo">Logo upload</label><input id="f-logo" type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="input" /><div className="hint">Use the retailer’s official logo from their press kit or network. Up to 1 MB.</div></div>
        <Text name="logoUrl" label="…or logo URL" value={r?.logoUrl} />
      </div>
      <Area name="description" label="About this store" value={r?.description} rows={3} />
      <Area name="termsSummary" label="Store policies summary" value={r?.termsSummary} rows={2} hint="Returns and shipping in plain words. Link to the retailer for the official version." />
      <div className="field"><span className="label">Categories</span><div className="checks">{cats.map((c) => <label key={c.id} className="check"><input type="checkbox" name="categoryIds" value={c.id} defaultChecked={chosen.has(c.id)} /> {c.name}</label>)}</div></div>
      <Pick name="primaryCategoryId" label="Primary category" value={primary} empty="First selected" options={cats.map((c) => [c.id, c.name])} />
      <div className="checks">
        <Check name="isActive" label="Visible on the site" checked={r ? r.isActive : true} />
        <Check name="isFeatured" label="Featured store" checked={r?.isFeatured} />
        <Check name="isSponsored" label="Sponsored (labeled)" checked={r?.isSponsored} />
      </div>
      <div className="form-grid"><Text name="seoTitle" label="SEO title" value={r?.seoTitle} /><Text name="seoDescription" label="SEO description" value={r?.seoDescription} /></div>
      <div className="form-actions"><button className="btn btn-primary">{r ? "Save retailer" : "Create retailer"}</button></div>
    </form>
  );
}
