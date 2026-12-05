/**
 * How the link monitor reads a check result.
 *
 * - broken: the request errored, or the page is gone (404/410) or the server failed (500/502/504...).
 * - inconclusive: the retailer refused an automated visitor. 401/403/405/429 are the usual
 *   bot blocks, and Amazon (among others) answers bots with 503 "Service Unavailable" while
 *   the same page loads fine for shoppers. These never count as broken.
 * - ok: anything else.
 */
export type LinkStatus = "ok" | "inconclusive" | "broken";

const BOT_BLOCK_CODES = new Set([401, 403, 405, 429, 503]);

export function classifyLinkCheck(statusCode: number | null, error: string | null): LinkStatus {
  if (error) return "broken";
  const code = statusCode ?? 0;
  if (BOT_BLOCK_CODES.has(code)) return "inconclusive";
  if (code === 404 || code === 410 || code >= 500) return "broken";
  return "ok";
}

/** Removes the "link-broken" flag once a later check is no longer broken. */
export function clearLinkBrokenFlag(flags: string[]): string[] {
  return flags.filter((f) => f !== "link-broken");
}
