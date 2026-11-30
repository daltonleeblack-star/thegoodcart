/** Per-browser memory for signup prompts. Lives in localStorage (no cookies) and fails quietly. */
const SUBSCRIBED = "gc_subscribed";

function get(key: string) { try { return window.localStorage.getItem(key); } catch { return null; } }
function set(key: string, value: string) { try { window.localStorage.setItem(key, value); } catch { /* storage blocked */ } }

export function markSubscribed() { set(SUBSCRIBED, "1"); }
export function isSubscribed() { return get(SUBSCRIBED) === "1"; }
export function hideFor(key: string, days: number) { set(key, String(Date.now() + days * 86_400_000)); }
export function isHidden(key: string) { const until = Number(get(key) || 0); return until > Date.now(); }
