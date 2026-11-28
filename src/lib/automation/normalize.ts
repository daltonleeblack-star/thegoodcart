import { sha256 } from "@/lib/crypto";
import { isValidHttpUrl, slugify } from "@/lib/utils";
import type { NormalizedPromotion } from "@/lib/affiliate/types";

export const stripHtml = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const SHOUTY = /^[^a-z]*[A-Z]{4,}[^a-z]*$/;
export function tidyTitle(t: string) {
  let s = stripHtml(t).replace(/\s*!{2,}/g, "!").replace(/\s+([,.!])/g, "$1");
  if (SHOUTY.test(s)) s = s.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
  return s.slice(0, 160);
}

/** Codes are kept exactly as the network supplied them, apart from surrounding whitespace. */
export function tidyCode(c: string | null | undefined) {
  if (!c) return null;
  const v = c.trim();
  if (!v || /^(n\/?a|none|no code( needed| required)?|null|-)$/i.test(v)) return null;
  return v;
}

export function deriveDiscount(text: string): { percent: number | null; amount: number | null } {
  const pct = /(\d{1,2}(?:\.\d+)?)\s?%\s?off/i.exec(text) ?? /save\s(\d{1,2})\s?%/i.exec(text);
  const amt = /\$(\d{1,4}(?:\.\d{2})?)\s?off/i.exec(text) ?? /save\s\$(\d{1,4})/i.exec(text);
  return { percent: pct ? Number(pct[1]) : null, amount: amt ? Number(amt[1]) : null };
}

export function mapOfferType(p: { code?: string | null; offerTypeHint?: string | null; title: string; freeShipping?: boolean }): string {
  const hint = `${p.offerTypeHint ?? ""} ${p.title}`.toLowerCase();
  if (p.code) return "CODE";
  if (/clearance|final sale|outlet/.test(hint)) return "CLEARANCE";
  if (/\bbogo\b|buy one,? get one|buy 1,? get 1/.test(hint)) return "BOGO";
  if (/free gift|gift with purchase|\bgwp\b/.test(hint)) return "GIFT";
  if (p.freeShipping || /free (standard )?shipping/.test(hint)) return "FREE_SHIPPING";
  if (/automatic|no code|applied at checkout|auto-?applied/.test(hint)) return "AUTOMATIC";
  return "SALE";
}

export type CleanPromotion = ReturnType<typeof cleanPromotion>;

export function cleanPromotion(p: NormalizedPromotion) {
  const title = tidyTitle(p.title || "");
  const description = p.description ? stripHtml(p.description).slice(0, 1200) : null;
  const code = tidyCode(p.code);
  const derived = deriveDiscount(`${title} ${description ?? ""}`);
  const freeShipping = p.freeShipping ?? /free (standard )?shipping/i.test(`${title} ${description ?? ""}`);
  const offerType = mapOfferType({ code, offerTypeHint: p.offerTypeHint, title, freeShipping });
  return {
    externalId: String(p.externalId),
    advertiserId: String(p.advertiserId),
    advertiserName: stripHtml(p.advertiserName || "").slice(0, 120),
    advertiserUrl: isValidHttpUrl(p.advertiserUrl) ? p.advertiserUrl! : null,
    title,
    description,
    code,
    offerType,
    isAutomatic: offerType === "AUTOMATIC",
    freeShipping,
    isExclusive: !!p.isExclusive,
    discountPercent: p.discountPercent ?? derived.percent,
    discountAmount: p.discountAmount ?? derived.amount,
    startsAt: p.startsAt ?? null,
    endsAt: p.endsAt ?? null,
    terms: p.terms ? stripHtml(p.terms).slice(0, 2000) : null,
    trackingUrl: p.trackingUrl?.trim() || null, // verbatim
    landingUrl: p.landingUrl?.trim() || null,
    categoryHint: p.categoryHint ?? null,
    isClearance: offerType === "CLEARANCE",
    raw: p.raw,
  };
}

/** Cross-network duplicate key: same store + same code (or same normalized title) + same end date. */
export function fingerprint(retailerId: string, p: { code: string | null; title: string; endsAt: Date | null }) {
  const core = p.code ? `code:${p.code.toUpperCase()}` : `title:${slugify(p.title).replace(/-/g, "")}`;
  return sha256(`${retailerId}|${core}|${p.endsAt ? p.endsAt.toISOString().slice(0, 10) : "open"}`).slice(0, 40);
}
