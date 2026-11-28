import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { decryptJson, encryptJson } from "@/lib/crypto";
import { fetchWithRetry, HttpError } from "@/lib/http";
import { parseJson } from "@/lib/json";
import { siteUrl } from "@/lib/utils";

/**
 * Constant Contact v3 API client.
 * Auth: OAuth 2.0 authorization code flow with PKCE, scopes contact_data campaign_data offline_access.
 * Tokens are encrypted at rest in the `constant_contact` Integration row and refreshed automatically.
 * Docs: https://developer.constantcontact.com/api_guide/index.html
 */
const AUTH_URL = "https://authz.constantcontact.com/oauth2/default/v1/authorize";
const TOKEN_URL = "https://authz.constantcontact.com/oauth2/default/v1/token";
const API = "https://api.cc.email/v3";
const KEY = "constant_contact";
export const CC_REDIRECT_PATH = "/api/integrations/constant-contact/callback";

type Tokens = { access_token: string; refresh_token?: string; expires_at: number };
export type CcSettings = {
  listIds?: Record<string, string>; // newsletter type -> list id
  tagIds?: Record<string, string>; // interest -> tag id
  fromName?: string; fromEmail?: string; replyTo?: string;
};

export function ccConfigured() {
  return !!(process.env.CONSTANT_CONTACT_CLIENT_ID && process.env.CONSTANT_CONTACT_CLIENT_SECRET);
}

export async function ccSettings(): Promise<CcSettings> {
  const row = await db.integration.findUnique({ where: { key: KEY } });
  return parseJson<CcSettings>(row?.settings, {});
}

export async function ccIsConnected() {
  const row = await db.integration.findUnique({ where: { key: KEY } });
  return !!row?.encryptedCredentials && row.status === "CONNECTED";
}

/** Step 1: returns the URL to send the admin to, plus the PKCE verifier + state to keep in a cookie. */
export function buildAuthorizeUrl() {
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: process.env.CONSTANT_CONTACT_CLIENT_ID ?? "",
    redirect_uri: siteUrl(CC_REDIRECT_PATH),
    response_type: "code",
    scope: "contact_data campaign_data offline_access",
    state, code_challenge: challenge, code_challenge_method: "S256",
  });
  return { url: `${AUTH_URL}?${params}`, verifier, state };
}

function basicAuth() {
  return `Basic ${Buffer.from(`${process.env.CONSTANT_CONTACT_CLIENT_ID}:${process.env.CONSTANT_CONTACT_CLIENT_SECRET}`).toString("base64")}`;
}

async function storeTokens(json: { access_token: string; refresh_token?: string; expires_in: number }, prev?: Tokens | null) {
  const tokens: Tokens = { access_token: json.access_token, refresh_token: json.refresh_token ?? prev?.refresh_token, expires_at: Date.now() + (json.expires_in - 60) * 1000 };
  await db.integration.update({ where: { key: KEY }, data: { encryptedCredentials: encryptJson(tokens), credentialHint: "OAuth tokens stored (encrypted)" } });
  return tokens;
}

/** Step 2: exchange the authorization code. */
export async function exchangeCode(code: string, verifier: string) {
  const res = await fetchWithRetry(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: siteUrl(CC_REDIRECT_PATH), code_verifier: verifier }).toString(),
  }, { retries: 1, label: "Constant Contact token" });
  await storeTokens(await res.json());
  const account = await ccRequest<{ organization_name?: string; contact_email?: string }>("/account/summary");
  await db.integration.update({ where: { key: KEY }, data: { status: "CONNECTED", isEnabled: true, lastTestedAt: new Date(), lastTestOk: true, lastError: null, credentialHint: `Connected to ${account.organization_name ?? "account"}` } });
  return account;
}

async function accessToken(): Promise<string> {
  const row = await db.integration.findUnique({ where: { key: KEY } });
  const tokens = decryptJson<Tokens>(row?.encryptedCredentials);
  if (!tokens) throw new Error("Constant Contact is not connected.");
  if (Date.now() < tokens.expires_at) return tokens.access_token;
  if (!tokens.refresh_token) throw new Error("Constant Contact session expired; reconnect in Admin → Integrations.");
  const res = await fetchWithRetry(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: basicAuth(), "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token }).toString(),
  }, { retries: 2, label: "Constant Contact refresh" }).catch(async (e) => {
    await db.integration.update({ where: { key: KEY }, data: { status: "ERROR", lastError: "Token refresh failed. Reconnect required." } });
    throw e;
  });
  return (await storeTokens(await res.json(), tokens)).access_token;
}

export async function ccRequest<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  const res = await fetchWithRetry(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json", ...(init.headers ?? {}) },
  }, { label: `Constant Contact ${path.split("?")[0]}` });
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Creates any missing lists (one per newsletter) and tags (one per interest), storing their ids in settings. */
export async function ensureListsAndTags(newsletters: Record<string, { name: string }>, interests: readonly string[]) {
  const settings = await ccSettings();
  const listIds = { ...(settings.listIds ?? {}) };
  const tagIds = { ...(settings.tagIds ?? {}) };
  const lists = await ccRequest<{ lists: { list_id: string; name: string }[] }>("/contact_lists?limit=500");
  for (const [type, n] of Object.entries(newsletters)) {
    const name = `The Good Cart · ${n.name}`;
    const found = lists.lists.find((l) => l.name === name);
    listIds[type] = found?.list_id ?? (await ccRequest<{ list_id: string }>("/contact_lists", { method: "POST", body: JSON.stringify({ name, favorite: true, description: `Signups from thegoodcart for ${n.name}` }) })).list_id;
  }
  const tags = await ccRequest<{ tags: { tag_id: string; name: string }[] }>("/contact_tags?limit=500");
  for (const i of interests) {
    const name = `Interest: ${i}`;
    const found = tags.tags.find((t) => t.name === name);
    tagIds[i] = found?.tag_id ?? (await ccRequest<{ tag_id: string }>("/contact_tags", { method: "POST", body: JSON.stringify({ name }) })).tag_id;
  }
  await db.integration.update({ where: { key: KEY }, data: { settings: JSON.stringify({ ...settings, listIds, tagIds }) } });
  return { listIds, tagIds };
}

/**
 * Add or update a contact who gave consent through one of our forms. Uses the sign_up_form endpoint,
 * which is Constant Contact's supported way to record explicit opt-in from a website form.
 * Contacts unsubscribed in Constant Contact are not resubscribed by this call unless they opt in again.
 */
export async function upsertContact(s: { email: string; firstName?: string | null; interests: string[]; newsletters: string[] }) {
  const settings = await ccSettings();
  const lists = s.newsletters.map((n) => settings.listIds?.[n]).filter(Boolean) as string[];
  if (!lists.length) throw new Error("No Constant Contact lists configured. Run 'Set up lists & tags' in Admin → Integrations.");
  const res = await ccRequest<{ contact_id: string; action: string }>("/contacts/sign_up_form", {
    method: "POST",
    body: JSON.stringify({ email_address: s.email, first_name: s.firstName || undefined, list_memberships: lists }),
  });
  const tagIds = s.interests.map((i) => settings.tagIds?.[i]).filter(Boolean) as string[];
  if (tagIds.length) {
    await ccRequest("/activities/contacts_taggings_add", { method: "POST", body: JSON.stringify({ source: { contact_ids: [res.contact_id] }, tag_ids: tagIds }) });
  }
  return res.contact_id;
}

export async function listUnsubscribedSince(since: Date) {
  const out: string[] = [];
  let path: string | null = `/contacts?status=unsubscribed&updated_after=${encodeURIComponent(since.toISOString())}&limit=500`;
  for (let i = 0; path && i < 20; i++) {
    const json: { contacts: { email_address: { address: string } }[]; _links?: { next?: { href: string } } } = await ccRequest(path);
    out.push(...json.contacts.map((c) => c.email_address.address.toLowerCase()));
    path = json._links?.next?.href?.replace(/^\/v3/, "") ?? null;
  }
  return out;
}

/** Creates the campaign in Constant Contact as a DRAFT. It is not scheduled or sent here. */
export async function createDraftCampaign(c: { name: string; subject: string; preheader?: string | null; html: string; listIds: string[] }) {
  const settings = await ccSettings();
  if (!settings.fromEmail) throw new Error("Set a verified 'from' email address in Constant Contact settings first.");
  const created = await ccRequest<{ campaign_id: string; campaign_activities: { campaign_activity_id: string; role: string }[] }>("/emails", {
    method: "POST",
    body: JSON.stringify({
      name: `${c.name} · ${new Date().toISOString().slice(0, 16)}`,
      email_campaign_activities: [{
        format_type: 5, from_name: settings.fromName || "The Good Cart", from_email: settings.fromEmail, reply_to_email: settings.replyTo || settings.fromEmail,
        subject: c.subject, preheader: c.preheader || undefined, html_content: c.html,
      }],
    }),
  });
  const activity = created.campaign_activities.find((a) => a.role === "primary_email")!;
  const current = await ccRequest<Record<string, unknown>>(`/emails/activities/${activity.campaign_activity_id}`);
  await ccRequest(`/emails/activities/${activity.campaign_activity_id}`, { method: "PUT", body: JSON.stringify({ ...current, contact_list_ids: c.listIds }) });
  return { campaignId: created.campaign_id, activityId: activity.campaign_activity_id };
}

/** Only called from the admin "Schedule" action, which requires the explicit sending authorization setting. */
export async function scheduleCampaign(activityId: string, when: Date) {
  return ccRequest(`/emails/activities/${activityId}/schedules`, { method: "POST", body: JSON.stringify({ scheduled_date: when.toISOString() }) });
}

export async function campaignStats(activityIds: string[]) {
  if (!activityIds.length) return [];
  const json = await ccRequest<{ results: { campaign_activity_id: string; stats: Record<string, number> }[] }>(`/reports/stats/email_campaign_activities/${activityIds.join(",")}`);
  return json.results;
}

export { HttpError };
