import { test } from "node:test";
import assert from "node:assert/strict";
import { decorateForNetwork, looksLikeBot, resolveDestination } from "../src/lib/tracking";

test("deal tracking URL is used verbatim, network params preserved", () => {
  const url = "https://goto.target.com/c/123/456/789?subId1=abc&u=https%3A%2F%2Fwww.target.com%2F";
  const r = resolveDestination({ dealTrackingUrl: url, retailerUrl: "https://www.target.com", clickId: "clk1" });
  assert.equal(r.kind, "deal-tracking");
  assert.equal(r.url, url);
});

test("placeholders in a tracking URL are filled with the click id and landing page", () => {
  const r = resolveDestination({ dealTrackingUrl: "https://net.example/c?u={url}&sid={subid}", dealOriginalUrl: "https://shop.example/sale", clickId: "clk 9" });
  assert.equal(r.url, "https://net.example/c?u=https%3A%2F%2Fshop.example%2Fsale&sid=clk%209");
});

test("program template used when the deal has no tracking URL", () => {
  const r = resolveDestination({ retailerUrl: "https://shop.example", program: { trackingUrlTemplate: "https://aff.example/r?url={url}&cid={clickid}", deepLinkEnabled: true }, clickId: "c1" });
  assert.equal(r.kind, "program-template");
  assert.equal(r.url, "https://aff.example/r?url=https%3A%2F%2Fshop.example&cid=c1");
});

test("falls back to the plain retailer URL and records it as untracked", () => {
  const r = resolveDestination({ retailerUrl: "https://shop.example", clickId: "c1" });
  assert.deepEqual(r, { url: "https://shop.example", kind: "untracked" });
  assert.equal(resolveDestination({ clickId: "c1" }).url, null);
});

test("Amazon tag is added only when missing, never overwritten", () => {
  const integ = { key: "amazon", settings: JSON.stringify({ associateTag: "goodcart-20" }) };
  assert.equal(decorateForNetwork("https://www.amazon.com/dp/B0", integ), "https://www.amazon.com/dp/B0?tag=goodcart-20");
  assert.equal(decorateForNetwork("https://www.amazon.com/dp/B0?tag=other-20", integ), "https://www.amazon.com/dp/B0?tag=other-20");
  assert.equal(decorateForNetwork("https://www.target.com/", integ), "https://www.target.com/");
});

test("bot detection", () => {
  assert.equal(looksLikeBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
  assert.equal(looksLikeBot(null), true);
  assert.equal(looksLikeBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1"), false);
});
