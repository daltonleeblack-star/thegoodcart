import { isValidHttpUrl } from "@/lib/utils";

export type QualityFlag =
  | "missing-title" | "missing-retailer" | "missing-link" | "invalid-tracking-url" | "invalid-landing-url"
  | "missing-expiry" | "dates-conflict" | "already-expired" | "suspicious-discount" | "suspicious-code"
  | "suspicious-language" | "duplicate" | "pending-update" | "many-failure-reports" | "link-broken" | "no-affiliate-link";

/** Flags that stop an offer from auto-publishing, even from a trusted source. */
export const BLOCKING_FLAGS: QualityFlag[] = ["missing-title", "missing-link", "invalid-tracking-url", "dates-conflict", "already-expired", "suspicious-discount", "suspicious-code", "suspicious-language"];

export const FLAG_LABELS: Record<QualityFlag, string> = {
  "missing-title": "Missing title", "missing-retailer": "Missing retailer", "missing-link": "No link to send shoppers to",
  "invalid-tracking-url": "Tracking URL is invalid", "invalid-landing-url": "Landing URL is invalid", "missing-expiry": "No expiration date",
  "dates-conflict": "Start date is after end date", "already-expired": "Already expired", "suspicious-discount": "Discount looks too good to be true",
  "suspicious-code": "Code format looks wrong", "suspicious-language": "Wording looks spammy", "duplicate": "Possible duplicate",
  "pending-update": "Import has proposed changes", "many-failure-reports": "Shoppers report it doesn't work", "link-broken": "Link check failed",
  "no-affiliate-link": "Not tracked (no affiliate link)",
};

export function checkQuality(d: {
  title: string | null; code: string | null; discountPercent: number | null; discountAmount: number | null;
  startsAt: Date | null; endsAt: Date | null; trackingUrl: string | null; originalUrl: string | null; description?: string | null;
  hasProgramTemplate?: boolean; workedNo?: number; workedYes?: number; expiredReports?: number;
}, now = new Date()): QualityFlag[] {
  const flags = new Set<QualityFlag>();
  if (!d.title || d.title.length < 4) flags.add("missing-title");
  if (d.trackingUrl && !isValidHttpUrl(d.trackingUrl.replace(/\{[a-z]+\}/g, "x"))) flags.add("invalid-tracking-url");
  if (d.originalUrl && !isValidHttpUrl(d.originalUrl)) flags.add("invalid-landing-url");
  if (!d.trackingUrl && !d.originalUrl && !d.hasProgramTemplate) flags.add("missing-link");
  if (!d.trackingUrl && !d.hasProgramTemplate && d.originalUrl) flags.add("no-affiliate-link");
  if (!d.endsAt) flags.add("missing-expiry");
  if (d.startsAt && d.endsAt && d.startsAt > d.endsAt) flags.add("dates-conflict");
  if (d.endsAt && d.endsAt <= now) flags.add("already-expired");
  if ((d.discountPercent ?? 0) > 90 || (d.discountAmount ?? 0) > 2000) flags.add("suspicious-discount");
  if (d.code && (d.code.length > 30 || d.code.length < 3 || /\s{2,}|https?:|[<>{}]/.test(d.code))) flags.add("suspicious-code");
  const text = `${d.title ?? ""} ${d.description ?? ""}`.toLowerCase();
  if (/free (iphone|ipad|gift card|money)|100% free|click here|guaranteed|act now|winner|\$\$\$/.test(text)) flags.add("suspicious-language");
  const no = d.workedNo ?? 0, yes = d.workedYes ?? 0, rep = d.expiredReports ?? 0;
  if (rep >= 3 || (no >= 3 && no > yes * 2)) flags.add("many-failure-reports");
  return [...flags];
}

export const hasBlocking = (flags: string[]) => flags.some((f) => (BLOCKING_FLAGS as string[]).includes(f));
