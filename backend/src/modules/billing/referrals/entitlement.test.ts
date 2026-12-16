import assert from "node:assert/strict";
import { test } from "node:test";
import type { professional_referral_application } from "@/external/generated/prisma/client";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";
import { projectReferralEntitlement } from "./entitlement";

const now = new Date("2026-12-15T12:00:00Z");
const end = new Date("2027-01-01T00:00:00Z");
const local = {
  id: "local",
  psychologist_id: "owner",
  status: "ativa",
  collection_policy: "manual_credit_v1",
};
const remote = {
  localSubscriptionId: local.id,
  accountId: "acct_test",
  mode: "test",
  cancelAtPeriodEnd: false,
  gatewayStatus: "active",
} as StripeCanonicalSubscription;
const application = {
  owner_id: "owner",
  subscription_id: local.id,
  gateway: "stripe",
  account_id: remote.accountId,
  mode: remote.mode,
  state: "applied",
  charged_cents: 0,
  applied_at: new Date("2026-12-01T00:00:00Z"),
  period_start: new Date("2026-12-01T00:00:00Z"),
  period_end: end,
} as professional_referral_application;

test("applied referral entitlement survives sync without turning cancellation into renewal", () => {
  assert.deepEqual(projectReferralEntitlement(local, remote, application, now), {
    status: "ativa",
    currentPeriodEnd: end,
  });
  for (const patch of [
    { status: "cancelada" },
    { collection_policy: "manual_credit_cancel_requested_v1" },
  ])
    assert.deepEqual(projectReferralEntitlement({ ...local, ...patch }, remote, application, now), {
      status: "cancelada",
      currentPeriodEnd: end,
    });
  for (const patch of [
    { cancelAtPeriodEnd: true },
    { gatewayStatus: "canceled" as const },
    { gatewayStatus: "incomplete_expired" as const },
  ])
    assert.deepEqual(projectReferralEntitlement(local, { ...remote, ...patch }, application, now), {
      status: "cancelada",
      currentPeriodEnd: end,
    });
});

test("unapplied, expired, future, charged or foreign referral evidence grants no access", () => {
  for (const patch of [
    { state: "reserved" },
    { state: "review_required" },
    { charged_cents: 1 },
    { owner_id: "other" },
    { subscription_id: "other" },
    { account_id: "acct_other" },
    { mode: "live" },
    { gateway: "mercadopago" },
    { applied_at: null },
    { applied_at: new Date(now.getTime() + 1) },
    { period_start: new Date(now.getTime() + 1) },
    { period_end: now },
    { period_end: new Date("invalid") },
  ])
    assert.equal(
      projectReferralEntitlement(local, remote, { ...application, ...patch }, now),
      null,
    );
  assert.equal(projectReferralEntitlement(local, remote, null, now), null);
  assert.equal(
    projectReferralEntitlement(
      local,
      { ...remote, localSubscriptionId: "other" },
      application,
      now,
    ),
    null,
  );
});
