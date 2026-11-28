import type { Deal } from "@prisma/client";
import { db } from "@/lib/db";
import { DEAL_STATUSES, OFFER_TYPES, OFFER_TYPE_LABELS } from "@/lib/constants";
import { Area, Check, Pick, Text } from "../../../_ui";
import { toInput } from "../../../_lib";
import { saveDeal } from "../actions";

export async function DealForm({ deal, defaults = {} }: { deal?: Deal | null; defaults?: Partial<Deal> }) {
  const d = { ...defaults, ...(deal ?? {}) } as Partial<Deal>;
  const [retailers, categories, programs, seasons] = await Promise.all([
    db.retailer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, isActive: true } }),
    db.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }], select: { id: true, name: true, parent: { select: { name: true } } } }),
    db.affiliateProgram.findMany({ include: { retailer: { select: { name: true } }, integration: { select: { name: true } } }, orderBy: { retailer: { name: "asc" } } }),
    db.seasonalEvent.findMany({ orderBy: { startsAt: "asc" }, select: { slug: true, name: true } }),
  ]);
  return (
    <form action={saveDeal} className="stack">
      {d.id && <input type="hidden" name="id" value={d.id} />}
      <div className="card">
        <h2>Offer</h2>
        <div className="form-grid">
          <Pick name="retailerId" label="Retailer" required value={d.retailerId} empty="Choose a retailer…" options={retailers.map((r) => [r.id, `${r.name}${r.isActive ? "" : " (hidden)"}`])} />
          <Pick name="offerType" label="Offer type" value={d.offerType ?? "CODE"} options={OFFER_TYPES.map((t) => [t, OFFER_TYPE_LABELS[t]])} />
        </div>
        <Text name="title" label="Title" required value={d.title} hint="Lead with the saving: “20% off sitewide”, “Free shipping on orders $50+”." />
        <div className="form-grid">
          <Text name="code" label="Promo code" value={d.code} hint="Only enter a code the retailer or network actually issued. Leave blank for sales." />
          <Text name="discountText" label="Display text (optional)" value={d.discountText} hint="Overrides the auto label, e.g. “Up to 40% off”." />
          <Text name="discountPercent" label="Discount %" type="number" step="0.1" value={d.discountPercent} />
          <Text name="discountAmount" label="Discount $" type="number" step="0.01" value={d.discountAmount} />
          <Text name="minimumPurchase" label="Minimum purchase $" type="number" step="0.01" value={d.minimumPurchase} />
        </div>
        <Area name="description" label="Description" value={d.description} rows={3} />
        <Area name="terms" label="Terms & exclusions" value={d.terms} rows={3} />
        <div className="checks">
          <Check name="isAutomatic" label="Applies automatically (no code)" checked={d.isAutomatic} />
          <Check name="freeShipping" label="Includes free shipping" checked={d.freeShipping} />
          <Check name="isClearance" label="Clearance" checked={d.isClearance} />
        </div>
      </div>

      <div className="card">
        <h2>Dates & publishing</h2>
        <div className="form-grid">
          <Text name="startsAt" label="Starts" type="datetime-local" value={toInput(d.startsAt)} hint="Leave blank if it’s live now." />
          <Text name="endsAt" label="Ends" type="datetime-local" value={toInput(d.endsAt)} hint="The deal is hidden automatically once this passes." />
          <Text name="publishAt" label="Publish at (optional)" type="datetime-local" value={toInput(d.publishAt)} hint="With status Published, a future time schedules it." />
          <Pick name="status" label="Status" value={d.status ?? "DRAFT"} options={DEAL_STATUSES.map((s) => [s, s.replace("_", " ").toLowerCase()])} />
        </div>
      </div>

      <div className="card">
        <h2>Links & tracking</h2>
        <Text name="trackingUrl" label="Affiliate tracking URL" value={d.trackingUrl} hint="Used exactly as entered. Network parameters are never stripped. {url}, {subid} and {clickid} placeholders are filled in on click." />
        <Text name="originalUrl" label="Landing page URL" value={d.originalUrl} hint="Where the offer lives on the retailer’s site." />
        <Pick name="affiliateProgramId" label="Affiliate program" value={d.affiliateProgramId} empty="None / use the retailer’s primary program" options={programs.map((p) => [p.id, `${p.retailer.name} · ${p.integration.name}${p.advertiserId ? ` (${p.advertiserId})` : ""}`])} />
      </div>

      <div className="card">
        <h2>Placement</h2>
        <div className="form-grid">
          <Pick name="categoryId" label="Category" value={d.categoryLocked ? d.categoryId : ""} empty={d.categoryId && !d.categoryLocked ? "Automatic (currently suggested)" : "Automatic"} options={categories.map((c) => [c.id, c.parent ? `${c.parent.name} › ${c.name}` : c.name])} hint="Choosing a category locks it so imports and auto-categorization won’t change it." />
          <Pick name="seasonalTag" label="Seasonal event" value={d.seasonalTag} empty="None" options={seasons.map((s) => [s.slug, s.name])} />
        </div>
        <div className="checks">
          <Check name="isFeatured" label="Featured" checked={d.isFeatured} />
          <Check name="isEditorsPick" label="Editor’s pick" checked={d.isEditorsPick} />
          <Check name="isExclusive" label="Exclusive (arranged for Good Cart)" checked={d.isExclusive} />
          <Check name="isSponsored" label="Sponsored placement (always labeled)" checked={d.isSponsored} />
        </div>
        <Text name="sponsorLabel" label="Sponsor label" value={d.sponsorLabel} placeholder="Sponsored" />
      </div>

      <div className="card">
        <h2>Product deal (optional)</h2>
        <div className="form-grid">
          <Text name="productName" label="Product name" value={d.productName} />
          <Text name="productImageUrl" label="Product image URL" value={d.productImageUrl} />
          <Text name="productPrice" label="Regular price $" type="number" step="0.01" value={d.productPrice} />
          <Text name="productSalePrice" label="Sale price $" type="number" step="0.01" value={d.productSalePrice} hint="Under $25 puts it in the Under $25 section." />
        </div>
        {d.id && <Text name="slug" label="URL slug" value={d.slug} />}
      </div>

      <div className="form-actions"><button className="btn btn-primary">{d.id ? "Save changes" : "Create deal"}</button><span className="hint">New deals are never marked verified. Use the verification panel after you test an offer yourself.</span></div>
    </form>
  );
}
