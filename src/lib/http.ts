export class HttpError extends Error {
  constructor(public status: number, message: string, public body?: string) { super(message); }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * fetch with a timeout that covers the whole response (headers and body), retries on network errors / 5xx, and rate-limit handling (429 + Retry-After).
 * Used by every outbound integration call.
 */
export async function fetchWithRetry(url: string, init: RequestInit = {}, opts: { retries?: number; timeoutMs?: number; label?: string; maxWaitMs?: number } = {}) {
  const retries = opts.retries ?? 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 20_000);
    try {
      const raw = await fetch(url, { ...init, signal: ctrl.signal, headers: { "User-Agent": "TheGoodCart/1.0 (+integration)", ...(init.headers ?? {}) } });
      // Read the whole body while the timeout is still armed. Clearing the timer as soon as headers arrived let a
      // server that sends headers and then stalls the body hang the caller until the function itself was killed.
      const bodyBuf = await raw.arrayBuffer();
      clearTimeout(timer);
      const res = new Response(bodyBuf.byteLength ? bodyBuf : null, { status: raw.status, statusText: raw.statusText, headers: raw.headers });
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, opts.maxWaitMs ?? 60_000) : 2 ** attempt * 1000;
        const body = await res.text().catch(() => "");
        // Keep what the server said (Retry-After + a slice of the body) so a persistent 429/5xx is diagnosable from the run log.
        const detail = [res.headers.get("retry-after") ? `retry-after ${res.headers.get("retry-after")}s` : "", body.replace(/\s+/g, " ").trim().slice(0, 200)].filter(Boolean).join("; ");
        lastErr = new HttpError(res.status, `${opts.label ?? "request"} failed with ${res.status}${detail ? ` (${detail})` : ""}`, body);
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
