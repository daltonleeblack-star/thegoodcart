import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { fetchWithRetry } from "../src/lib/http";

// A server that sends headers, then stalls the body forever (what Awin's transactions call appeared to do).
test("fetchWithRetry times out when the body stalls after the headers", async () => {
  const srv = http.createServer((_req, res) => { res.writeHead(200, { "content-type": "application/json" }); res.write("["); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const { port } = srv.address() as AddressInfo;
  const started = Date.now();
  try {
    await assert.rejects(fetchWithRetry(`http://127.0.0.1:${port}/`, {}, { retries: 0, timeoutMs: 300 }));
    assert.ok(Date.now() - started < 5_000);
  } finally {
    srv.closeAllConnections();
    srv.close();
  }
});
