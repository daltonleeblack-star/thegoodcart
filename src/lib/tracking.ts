import { isValidHttpUrl } from "./utils";
import { parseJson } from "./json";

type ProgramLike = { trackingUrlTemplate: string | null; deepLinkEnabled: boolean } | null;
type IntegrationLike = { key: string; settings: string } | null;

/**
 * Resolve where a click should go.
 * Rules: an explicit deal tracking URL is used verbatim (network params are never stripped or rewritten);
 * otherwise a program template is filled in; otherwise we fall back to the plain retailer URL and record it as untracked.
 */
export function resolveDestination(input: {
  dealTrackingUrl?: string | null; dealOriginalUrl?: string | null; retailerUrl?: string | null;
  program?: ProgramLike; integration?: IntegrationLike; clickId: string;
}): { url: string | null; kind: "deal-tracking" | "program-template" | "untracked" } {
  const landing = input.dealOriginalUrl || input.retailerUrl || null;

  if (input.dealTrackingUrl && isValidHttpUrl(input.dealTrackingUrl.replace(/\{[a-z]+\}/g, "x"))) {
    return { url: fillPlaceholders(input.dealTrackingUrl, landing, input.clickId), kind: "deal-tracking" };
  }
  const tpl = input.program?.trackingUrlTemplate;
  if (tpl && isValidHttpUrl(tpl.replace(/\{[a-z]+\}/g, "x"))) {
    const url = fillPlaceholders(tpl, input.program!.deepLinkEnabled || tpl.includes("{url}") ? landing : null, input.clickId);
    return { url: decorateForNetwork(url, input.integration), kind: "program-template" };
  }
  if (landing && isValidHttpUrl(landing)) return { url: decorateForNetwork(landing, input.integration), kind: "untracked" };
  return { url: null, kind: "untracked" };
}

function fillPlaceholders(tpl: string, landing: string | null, clickId: string) {
  return tpl
    .replace(/\{url\}/g, landing ? encodeURIComponent(landing) : "")
    .replace(/\{subid\}/g, encodeURIComponent(clickId))
    .replace(/\{clickid\}/g, encodeURIComponent(clickId));
}

/** Only adds parameters that are missing; never overwrites existing tracking parameters. */
export function decorateForNetwork(url: string, integration: IntegrationLike | undefined) {
  if (!integration) return url;
  const settings = parseJson<Record<string, string>>(integration.settings, {});
  try {
    const u = new URL(url);
    if (integration.key === "amazon" && settings.associateTag && /(^|\.)amazon\./.test(u.host) && !u.searchParams.has("tag")) {
      u.searchParams.set("tag", settings.associateTag);
      return u.toString();
    }
  } catch { /* leave untouched */ }
  return url;
}

export function looksLikeBot(ua: string | null) {
  return !ua || /bot|crawler|spider|crawling|preview|facebookexternalhit|slurp|headless|lighthouse/i.test(ua);
}
