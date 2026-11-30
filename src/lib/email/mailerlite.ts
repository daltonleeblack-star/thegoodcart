import { db } from "@/lib/db";
import { fetchWithRetry, HttpError } from "@/lib/http";
import { parseJson } from "@/lib/json";

/**
 * MailerLite API client (https://connect.mailerlite.com/api).
 * Auth: an API token from MailerLite → Integrations → API, set as MAILERLITE_API_KEY in the server
 * environment. It is never stored in the database or sent to the browser.
 * Group ids and the interests field key live in the `mailerlite` Integration row's settings (not secret).
 * Docs: https://developers.mailerlite.com/docs/
 */
const API = "https://connect.mailerlite.com/api";
export const ML_KEY = "mailerlite";
const INTERESTS_FIELD = { name: "Interests", key: "interests" };

export type MlSettings = {
  groupIds?: Record<string, string>; // newsletter type -> group id
  interestsField?: string; // custom field key holding the subscriber's interests
  fromName?: string; fromEmail?: string; replyTo?: string;
};

/** True when the API token is present in the environment. Says nothing about whether it works. */
export function mlConfigured() {
  return !!process.env.MAILERLITE_API_KEY;
}

export async function mlSettings(): Promise<MlSettings> {
  const row = await db.integration.findUnique({ where: { key: ML_KEY } });
  const s = parseJson<MlSettings>(row?.settings, {});
  // MAILERLITE_GROUP_ID is the group for The Weekly Cart; it wins over anything stored.
  const envGroup = process.env.MAILERLITE_GROUP_ID?.trim();
  return { ...s, fromEmail: s.fromEmail || process.env.MAILERLITE_FROM_EMAIL || undefined, groupIds: { ...(s.groupIds ?? {}), ...(envGroup ? { WEEKLY_CART: envGroup } : {}) } };
}

/** Configured and the last connection test passed. Used to decide whether to sync. */
export async function mlIsConnected() {
  if (!mlConfigured()) return false;
  const row = await db.integration.findUnique({ where: { key: ML_KEY } });
  return row?.status === "CONNECTED";
}

export async function mlRequest<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const key = process.env.MAILERLITE_API_KEY;
  if (!key) throw new Error("MAILERLITE_API_KEY is not set.");
  const res = await fetchWithRetry(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json", ...(init.headers ?? {}) },
  }, { label: `MailerLite ${init.method ?? "GET"} ${path.split("?")[0]}` });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Calls a cheap read endpoint and records the result on the Integration row. */
export async function testConnection() {
  try {
    await mlRequest("/groups?limit=1");
    await db.integration.update({ where: { key: ML_KEY }, data: { status: "CONNECTED", isEnabled: true, lastTestedAt: new Date(), lastTestOk: true, lastError: null, credentialHint: "API token set in server environment" } });
    return { ok: true as const };
  } catch (e) {
    const message = e instanceof HttpError && e.status === 401 ? "MailerLite rejected the API token (401). Create a new token and update MAILERLITE_API_KEY." : e instanceof Error ? e.message : String(e);
    await db.integration.update({ where: { key: ML_KEY }, data: { status: "ERROR", lastTestedAt: new Date(), lastTestOk: false, lastError: message.slice(0, 300) } });
    return { ok: false as const, message };
  }
}

type Group = { id: string; name: string };

async function findGroup(name: string): Promise<Group | undefined> {
  const json = await mlRequest<{ data: Group[] }>(`/groups?limit=100&filter[name]=${encodeURIComponent(name)}`);
  return json.data.find((g) => g.name === name);
}

/**
 * Creates any missing groups (one per newsletter) and the Interests custom field, or reuses ones
 * that already exist with the same name. The Weekly Cart uses MAILERLITE_GROUP_ID when it's set.
 */
export async function ensureGroupsAndFields(newsletters: Record<string, { name: string }>) {
  const settings = await mlSettings();
  const groupIds = { ...(settings.groupIds ?? {}) };
  for (const [type, n] of Object.entries(newsletters)) {
    if (groupIds[type]) continue;
    const name = `The Good Cart · ${n.name}`;
    groupIds[type] = (await findGroup(name))?.id ?? (await mlRequest<{ data: Group }>("/groups", { method: "POST", body: JSON.stringify({ name }) })).data.id;
  }
  const fields = await mlRequest<{ data: { key: string; name: string }[] }>(`/fields?limit=100&filter[keyword]=${encodeURIComponent(INTERESTS_FIELD.name)}`);
  const field = fields.data.find((f) => f.key === INTERESTS_FIELD.key || f.name === INTERESTS_FIELD.name)
    ?? (await mlRequest<{ data: { key: string; name: string } }>("/fields", { method: "POST", body: JSON.stringify({ name: INTERESTS_FIELD.name, type: "text" }) })).data;
  const row = await db.integration.findUniqueOrThrow({ where: { key: ML_KEY } });
  const stored = parseJson<MlSettings>(row.settings, {});
  await db.integration.update({ where: { key: ML_KEY }, data: { settings: JSON.stringify({ ...stored, groupIds, interestsField: field.key }) } });
  return { groupIds, interestsField: field.key };
}

const mlDate = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

/**
 * Add or update a subscriber who gave consent through one of our forms. Groups are only ever added.
 * `freshOptIn` is true only when the person just ticked the consent box: that is the one case where we
 * ask MailerLite to reactivate an unsubscribed address (`resubscribe`). Background syncs never do, and
 * MailerLite answers them with a 422 for unsubscribed addresses (see isUnsubscribedError).
 */
export async function upsertSubscriber(s: { email: string; firstName?: string | null; interests: string[]; newsletters: string[]; consentAt?: Date | null; freshOptIn?: boolean }) {
  const settings = await mlSettings();
  const groups = s.newsletters.map((n) => settings.groupIds?.[n]).filter(Boolean) as string[];
  if (!groups.length) throw new Error("No MailerLite group for this newsletter. Set MAILERLITE_GROUP_ID or run “Set up groups” in Admin → Integrations → MailerLite.");
  const fields: Record<string, string> = {};
  if (s.firstName) fields.name = s.firstName;
  if (settings.interestsField && s.interests.length) fields[settings.interestsField] = s.interests.join(", ");
  const res = await mlRequest<{ data: { id: string } }>("/subscribers", {
    method: "POST",
    body: JSON.stringify({
      email: s.email, fields, groups,
      ...(s.freshOptIn ? { status: "active", resubscribe: true } : {}),
      ...(s.consentAt ? { opted_in_at: mlDate(s.consentAt) } : {}),
    }),
  });
  return res.data.id;
}

/** Emails unsubscribed in MailerLite since `since`, so they're honored here too. */
/** MailerLite refuses (422) to update an unsubscribed, bounced or junk subscriber without `resubscribe`. */
export function isUnsubscribedError(e: unknown) {
  return e instanceof HttpError && e.status === 422 && /unsubscrib|bounced|junk/i.test(e.body ?? "");
}

export async function listUnsubscribedSince(since: Date) {
  const out: string[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 50; i++) {
    const q = new URLSearchParams({ "filter[status]": "unsubscribed", limit: "1000" });
    if (cursor) q.set("cursor", cursor);
    const json: { data: { email: string; unsubscribed_at?: string | null }[]; meta?: { next_cursor?: string | null } } = await mlRequest(`/subscribers?${q}`);
    for (const s of json.data) {
      const at = s.unsubscribed_at ? new Date(s.unsubscribed_at.replace(" ", "T") + (s.unsubscribed_at.includes("Z") ? "" : "Z")) : null;
      if (!at || Number.isNaN(at.getTime()) || at >= since) out.push(s.email.toLowerCase());
    }
    cursor = json.meta?.next_cursor ?? null;
    if (!cursor) break;
  }
  return out;
}

/**
 * Creates the campaign in MailerLite as a DRAFT. It is not scheduled or sent here.
 * Custom HTML content needs a paid MailerLite plan. On the free plan MailerLite refuses `content`, so we
 * retry without it and the body is designed in MailerLite's editor (the approved HTML stays here as the reference).
 */
export async function createDraftCampaign(c: { name: string; subject: string; html: string; groupIds: string[] }) {
  const settings = await mlSettings();
  if (!settings.fromEmail) throw new Error("Set a verified 'from' email address in Integrations → MailerLite first.");
  const email = { subject: c.subject, from_name: settings.fromName || "The Good Cart", from: settings.fromEmail, ...(settings.replyTo ? { reply_to: settings.replyTo } : {}) };
  const body = (withContent: boolean) => JSON.stringify({
    name: `${c.name} · ${new Date().toISOString().slice(0, 16)}`,
    type: "regular",
    emails: [withContent ? { ...email, content: c.html } : email],
    groups: c.groupIds,
  });
  try {
    const r = await mlRequest<{ data: { id: string } }>("/campaigns", { method: "POST", body: body(true) });
    return { campaignId: r.data.id, htmlIncluded: true };
  } catch (e) {
    if (!(e instanceof HttpError) || ![402, 403, 422].includes(e.status) || !/content|plan|html/i.test(e.body ?? "")) throw e;
    const r = await mlRequest<{ data: { id: string } }>("/campaigns", { method: "POST", body: body(false) });
    return { campaignId: r.data.id, htmlIncluded: false };
  }
}

let utcTimezoneId: string | undefined;
async function utcTimezone() {
  if (utcTimezoneId) return utcTimezoneId;
  const json = await mlRequest<{ data: { id: string | number; name: string; offset: number }[] }>("/timezones");
  const tz = json.data.find((t) => ["UTC", "Etc/UTC", "Etc/GMT", "GMT"].includes(t.name)) ?? json.data.find((t) => t.offset === 0 && /utc|gmt/i.test(t.name));
  if (!tz) throw new Error("Couldn't find MailerLite's UTC timezone, so the send time can't be set safely. Schedule it in MailerLite instead.");
  return (utcTimezoneId = String(tz.id));
}

/**
 * Only called from the admin "Schedule" action, which requires the explicit sending authorization setting.
 * MailerLite only schedules a campaign whose email has been designed, so on the free plan design it first.
 */
export async function scheduleCampaign(campaignId: string, when: Date) {
  const iso = when.toISOString();
  return mlRequest(`/campaigns/${campaignId}/schedule`, {
    method: "POST",
    body: JSON.stringify({ delivery: "scheduled", schedule: { date: iso.slice(0, 10), hours: iso.slice(11, 13), minutes: iso.slice(14, 16), timezone_id: await utcTimezone() } }),
  });
}

export async function campaignStats(campaignId: string) {
  type Stats = { sent?: number; opens_count?: number; clicks_count?: number; unsubscribes_count?: number };
  const json = await mlRequest<{ data: { status: string; stats?: Stats; emails?: { stats?: Stats }[] } }>(`/campaigns/${campaignId}`);
  const st = json.data.emails?.[0]?.stats ?? json.data.stats ?? {};
  return { status: json.data.status, sends: st.sent ?? null, opens: st.opens_count ?? null, clicks: st.clicks_count ?? null, unsubscribes: st.unsubscribes_count ?? null };
}

export { HttpError };
