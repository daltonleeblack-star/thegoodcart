import { test } from "node:test";
import assert from "node:assert/strict";
import { awin } from "../src/lib/affiliate/connectors/awin";
import type { ConnectorContext } from "../src/lib/affiliate/types";

// Regression: the window loop never ended (each window's end was "now", then compared with a later "now"),
// so a 45-day import kept calling Awin until it was rate-limited or the function timed out.
test("Awin commission import makes one call per 30-day window and stops", async () => {
  const calls: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL) => { calls.push(String(url)); return new Response("[]", { status: 200 }); }) as typeof fetch;
  try {
    const ctx = { credentials: { apiToken: "t", publisherId: "1" }, log: () => {} } as unknown as ConnectorContext;
    const rows = await awin.fetchCommissions!(ctx, new Date(Date.now() - 45 * 86_400_000));
    assert.equal(rows.length, 0);
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});
