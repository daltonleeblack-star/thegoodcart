import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyLinkCheck, clearLinkBrokenFlag } from "../src/lib/automation/link-status";

test("Amazon-style 503 bot blocks are inconclusive, not broken", () => {
  assert.equal(classifyLinkCheck(503, null), "inconclusive");
  for (const code of [401, 403, 405, 429]) assert.equal(classifyLinkCheck(code, null), "inconclusive");
});

test("missing pages, server errors and network errors are broken", () => {
  for (const code of [404, 410, 500, 502, 504]) assert.equal(classifyLinkCheck(code, null), "broken");
  assert.equal(classifyLinkCheck(null, "The operation was aborted"), "broken");
});

test("normal responses are ok", () => {
  assert.equal(classifyLinkCheck(200, null), "ok");
  assert.equal(classifyLinkCheck(301, null), "ok");
});

test("clearLinkBrokenFlag keeps other flags", () => {
  assert.deepEqual(clearLinkBrokenFlag(["link-broken", "no-affiliate-link"]), ["no-affiliate-link"]);
  assert.deepEqual(clearLinkBrokenFlag(["duplicate"]), ["duplicate"]);
});
