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
