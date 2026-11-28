export function slugify(input: string): string {
  return input.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export function formatDate(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-US", opts).format(new Date(d));
}

export function formatMoney(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

export function timeLeft(endsAt: Date | string | null | undefined, now = new Date()): string | null {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - now.getTime();
  if (ms <= 0) return "Expired";
  const h = Math.floor(ms / 3_600_000);
  if (h < 1) return "Ends in under an hour";
  if (h < 24) return `Ends in ${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.floor(h / 24);
  if (d <= 7) return `Ends in ${d} day${d === 1 ? "" : "s"}`;
  return `Ends ${formatDate(endsAt, { month: "short", day: "numeric" })}`;
}

export function siteUrl(path = "") {
  const base = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

export function isValidHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try { const u = new URL(value); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; }
}

export function hostOf(url: string | null | undefined) {
  try { return url ? new URL(url).host.replace(/^www\./, "") : null; } catch { return null; }
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}
