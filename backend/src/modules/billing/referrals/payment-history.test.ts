import assert from "node:assert/strict";
import { test } from "node:test";
import type { professional_referral_application } from "@/external/generated/prisma/client";
import type { professional_subscription } from "@/interfaces/objects";
import { referralCoverageHistoryItem } from "./payment-history";

const now = new Date("2026-12-15T12:00:00Z");
const subscription = {
  id: "sub-local",
  psychologist_id: "owner",
  gateway: "stripe",
  gateway_mode: "test",
  gateway_account_id: "acct_test",
  status: "cancelada",
} as professional_subscription;
const row = {
  id: "application",
  owner_id: "owner",
  subscription_id: "sub-local",
  gateway: "stripe",
  mode: "test",
  account_id: "acct_test",
  state: "applied",
  charged_cents: 0,
  applied_at: now,
  period_start: now,
  period_end: new Date("2027-01-14T12:00:00Z"),
} as professional_referral_application;

test("covered month remains zero-cost history after cancellation, without payment or invoice identity", () => {
  const item = referralCoverageHistoryItem(row, subscription, now)!;
  assert.equal(item.amount_cents, 0);
  assert.equal(item.status, "processado");
  assert.equal(item.status_label, "Coberto por indicação");
  assert.equal(item.payment_id, undefined);
  assert.equal(item.invoice, undefined);
});

test("covered history rejects pending, cross-owner, cross-account and charged applications", () => {
  for (const patch of [
    { owner_id: "other" },
    { subscription_id: "other" },
    { account_id: "other" },
    { mode: "live" },
    { gateway: "mercadopago" },
    { state: "reserved" },
    { state: "review_required" },
    { charged_cents: 1 },
    { applied_at: null },
    { applied_at: new Date(now.getTime() + 1) },
    { period_end: now },
    { period_start: new Date(Number.NaN) },
  ])
    assert.equal(referralCoverageHistoryItem({ ...row, ...patch }, subscription, now), null);
});
