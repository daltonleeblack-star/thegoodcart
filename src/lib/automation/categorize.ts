import { db } from "@/lib/db";

type Cat = { id: string; slug: string; name: string; keywords: string | null; parentId: string | null };

let cache: { at: number; cats: Cat[] } | null = null;
async function categories() {
  if (!cache || Date.now() - cache.at > 60_000) {
    cache = { at: Date.now(), cats: await db.category.findMany({ where: { isActive: true }, select: { id: true, slug: true, name: true, keywords: true, parentId: true } }) };
  }
  return cache.cats;
}

/**
 * Keyword-based auto-categorization. Admins tune it by editing each category's keywords
 * (no code change). A manual category choice on a deal (categoryLocked) is never overridden.
 * Returns the best match with a confidence 0–1, or null.
 */
export async function categorize(input: { title: string; description?: string | null; categoryHint?: string | null; retailerPrimaryCategoryId?: string | null }) {
  const cats = await categories();
  const text = ` ${[input.title, input.description, input.categoryHint].filter(Boolean).join(" ").toLowerCase()} `;
  let best: { id: string; score: number } | null = null;
  for (const c of cats) {
    const terms = [c.name.toLowerCase(), ...(c.keywords ?? "").split(",").map((k) => k.trim().toLowerCase()).filter(Boolean)];
    let score = 0;
    for (const t of terms) {
      if (!t) continue;
      const re = new RegExp(`[^a-z]${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?[^a-z]`);
      if (re.test(text)) score += t.split(" ").length > 1 ? 2 : 1;
    }
    if (input.categoryHint && input.categoryHint.toLowerCase().includes(c.name.toLowerCase().split(" ")[0])) score += 2;
    if (c.parentId) score += 0.25; // prefer the more specific subcategory on ties
    if (score > 0 && (!best || score > best.score)) best = { id: c.id, score };
  }
  if (best && best.score >= 1) return { categoryId: best.id, confidence: Math.min(1, best.score / 4) };
  if (input.retailerPrimaryCategoryId) return { categoryId: input.retailerPrimaryCategoryId, confidence: 0.3 };
  return null;
}

export function clearCategoryCache() { cache = null; }
