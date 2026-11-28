import { test } from "node:test";
import assert from "node:assert/strict";
import { checkQuality, hasBlocking } from "../src/lib/automation/quality";
import { computeScore } from "../src/lib/deals";

const base = { title: "20% off home", code: "HOME20", discountPercent: 20, discountAmount: null, startsAt: null, endsAt: new Date(Date.now() + 5 * 86_400_000), trackingUrl: "https://net.example/c?u=x", originalUrl: "https://shop.example" };

test("a clean offer has no blocking flags", () => {
  assert.equal(hasBlocking(checkQuality(base)), false);
});

test("suspicious, expired and conflicting offers are blocked from auto-publish", () => {
  assert.ok(hasBlocking(checkQuality({ ...base, discountPercent: 99 })));
  assert.ok(hasBlocking(checkQuality({ ...base, endsAt: new Date(Date.now() - 1000) })));
  assert.ok(hasBlocking(checkQuality({ ...base, startsAt: new Date(Date.now() + 9 * 86_400_000) })));
  assert.ok(hasBlocking(checkQuality({ ...base, title: "" })));
});

test("missing affiliate link is flagged but not blocking", () => {
  const f = checkQuality({ ...base, trackingUrl: null });
  assert.ok(f.includes("no-affiliate-link"));
  assert.equal(hasBlocking(f), false);
});

test("score rewards savings, engagement and verification; penalizes reports; never uses commission", () => {
  const d = { discountPercent: 20, discountAmount: null, freeShipping: false, verificationStatus: "UNVERIFIED", isExclusive: false, clickCount: 0, copyCount: 0, workedYes: 0, workedNo: 0, expiredReports: 0, createdAt: new Date(), endsAt: null };
  const s = computeScore(d);
  assert.ok(computeScore({ ...d, discountPercent: 40 }) > s);
  assert.ok(computeScore({ ...d, clickCount: 200 }) > s);
  assert.ok(computeScore({ ...d, verificationStatus: "VERIFIED" }) > s);
  assert.ok(computeScore({ ...d, expiredReports: 4 }) < s);
  assert.equal(computeScore({ ...d, commissionRateBps: 2000 } as typeof d), s);
});
