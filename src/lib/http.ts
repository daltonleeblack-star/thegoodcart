export class HttpError extends Error {
  constructor(public status: number, message: string, public body?: string) { super(message); }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * fetch with timeout, retries on network errors / 5xx, and rate-limit handling (429 + Retry-After).
 * Used by every outbound integration call.
 */
export async function fetchWithRetry(url: string, init: RequestInit = {}, opts: { retries?: number; timeoutMs?: number; label?: string } = {}) {
  const retries = opts.retries ?? 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 20_000);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal, headers: { "User-Agent": "TheGoodCart/1.0 (+integration)", ...(init.headers ?? {}) } });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 60_000) : 2 ** attempt * 1000;
        lastErr = new HttpError(res.status, `${opts.label ?? "request"} failed with ${res.status}`, await res.text().catch(() => ""));
        if (attempt < retries) { await sleep(wait); continue; }
        throw lastErr;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new HttpError(res.status, `${opts.label ?? "request"} failed with ${res.status}: ${body.slice(0, 300)}`, body);
      }
      return res;
    } catch (e) {
      clearTimeout(timer);
      if (e instanceof HttpError && e.status < 500 && e.status !== 429) throw e;
      lastErr = e;
      if (attempt < retries) { await sleep(2 ** attempt * 1000); continue; }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
