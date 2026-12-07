import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveDiscount, fingerprint, mapOfferType, stripHtml, tidyCode, tidyTitle } from "../src/lib/automation/normalize";

test("codes are kept exactly, placeholders become null", () => {
  assert.equal(tidyCode("  SAVE20 "), "SAVE20");
  assert.equal(tidyCode("saVe20"), "saVe20");
  for (const v of ["N/A", "none", "No code needed", "-", ""]) assert.equal(tidyCode(v), null);
});

test("titles are cleaned of HTML and shouting", () => {
  assert.equal(stripHtml("<b>20% off</b>&nbsp;shoes"), "20% off shoes");
  assert.equal(tidyTitle("HUGE SALE!!! 40% OFF EVERYTHING"), "Huge Sale! 40% Off Everything");
});

test("discounts are derived from text", () => {
  assert.deepEqual(deriveDiscount("Take 25% off sitewide"), { percent: 25, amount: null });
  assert.deepEqual(deriveDiscount("$10 off orders of $50+"), { percent: null, amount: 10 });
});

test("offer types are mapped", () => {
  assert.equal(mapOfferType({ code: "X", title: "20% off" }), "CODE");
  assert.equal(mapOfferType({ title: "Buy one, get one free tees" }), "BOGO");
  assert.equal(mapOfferType({ title: "Free shipping on all orders" }), "FREE_SHIPPING");
  assert.equal(mapOfferType({ title: "Clearance: up to 70% off" }), "CLEARANCE");
  assert.equal(mapOfferType({ title: "Spring sale" }), "SALE");
});

test("fingerprint is stable and sensitive to code and dates", () => {
  const end = new Date("2026-12-01T00:00:00Z");
  const a = fingerprint("r1", { code: "SAVE", title: "20% off", endsAt: end });
  assert.equal(a, fingerprint("r1", { code: "SAVE", title: "20% off", endsAt: end }));
  assert.notEqual(a, fingerprint("r1", { code: "SAVE2", title: "20% off", endsAt: end }));
  assert.notEqual(a, fingerprint("r2", { code: "SAVE", title: "20% off", endsAt: end }));
});

test("dateWindows splits a 45-day range into windows of 30 days or less", async () => {
  const { dateWindows } = await import("../src/lib/affiliate/parse");
  const to = new Date("2026-12-07T00:00:00Z");
  const from = new Date(to.getTime() - 45 * 86_400_000);
  const w = dateWindows(from, to, 30);
  assert.equal(w.length, 2);
  assert.equal(w[0][0].getTime(), from.getTime());
  assert.equal(w[1][1].getTime(), to.getTime());
  assert.equal(w[0][1].getTime(), w[1][0].getTime());
  for (const [a, b] of w) assert.ok(b.getTime() - a.getTime() <= 30 * 86_400_000);
  assert.deepEqual(dateWindows(to, to, 30), []);
});

test("CJ 'No Joined Advertisers' is recognized as an empty feed", async () => {
  const { isNoJoinedAdvertisers } = await import("../src/lib/affiliate/connectors/cj");
  const { HttpError } = await import("../src/lib/http");
  assert.equal(isNoJoinedAdvertisers(new HttpError(400, "CJ link search failed with 400", "<cj-api><error-message>No Joined Advertisers</error-message></cj-api>")), true);
  assert.equal(isNoJoinedAdvertisers(new HttpError(401, "unauthorized", "Not Authorized")), false);
  assert.equal(isNoJoinedAdvertisers(new Error("network")), false);
});
