import assert from "node:assert/strict";
import test from "node:test";
import type { professional_referral_registration } from "@/external/generated/prisma/client";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";
import { canEndReferralTrial, canEndRemoteReferralTrial } from "./admin-trial-policy";
import { projectReferralTrialEntitlement } from "./entitlement";
import { REFERRAL_DAY_MS } from "./trial-policy";

const start = new Date("2026-12-01T00:00:00Z");
const now = new Date("2026-12-18T00:00:00Z");
const end = new Date(start.getTime() + 30 * REFERRAL_DAY_MS);
const local = {
  id: "local",
  psychologist_id: "recipient",
  gateway_subscription_id: "sub_test",
  gateway_mode: "test",
  gateway_account_id: "acct_test",
  status: "cancelada",
  collection_policy: "manual_credit_cancel_requested_v1",
};
const trial = {
  id: "trial",
  state: "trial",
  recipient_id: "recipient",
  subscription_id: "local",
  gateway: "stripe",
  mode: "test",
  account_id: "acct_test",
  trial_started_at: start,
  trial_ends_at: end,
  qualification_ends_at: new Date(start.getTime() + 90 * REFERRAL_DAY_MS),
  validation_source: "admin_approved",
  validation_reference: "approved",
} as professional_referral_registration;
const remote = {
  localSubscriptionId: "local",
  trialEnd: end,
  gatewayStatus: "trialing",
  latestInvoiceAmountPaid: 0,
  mode: "test",
  accountId: "acct_test",
} as StripeCanonicalSubscription;

test("only a scoped ongoing referral trial can be ended, including cancelled renewal", () => {
  assert.equal(canEndReferralTrial(trial, local, now), true);
  assert.equal(canEndReferralTrial({ ...trial, state: "cancelled" }, local, now), true);
  for (const patch of [
    { state: "pending_validation" },
    { state: "expired" },
    { state: "qualified" },
    { trial_started_at: null },
    { recipient_id: "foreign" },
    { subscription_id: "foreign" },
    { account_id: "foreign" },
    { mode: "live" },
  ])
    assert.equal(canEndReferralTrial({ ...trial, ...patch }, local, now), false);
  assert.equal(canEndReferralTrial(trial, local, end), false);
});

test("remote trial ending rejects a paid conversion, payment, different contract or changed trial", () => {
  const expected = { localSubscriptionId: "local", trialEnd: end };
  assert.equal(canEndRemoteReferralTrial(remote, expected, now), true);
  assert.equal(
    canEndRemoteReferralTrial({ ...remote, gatewayStatus: "canceled" }, expected, now),
    true,
  );
  for (const patch of [
    { gatewayStatus: "active" },
    { gatewayStatus: "past_due" },
    { latestInvoiceAmountPaid: 2990 },
    { localSubscriptionId: "foreign" },
    { trialEnd: now },
  ])
    assert.equal(canEndRemoteReferralTrial({ ...remote, ...patch }, expected, now), false);
  assert.equal(canEndRemoteReferralTrial(remote, expected, end), false);
});

test("admin-ended trial cannot be reactivated by provider synchronization", () => {
  assert.ok(projectReferralTrialEntitlement(local, remote, trial, now));
  assert.equal(
    projectReferralTrialEntitlement(
      local,
      { ...remote, gatewayStatus: "canceled" },
      { ...trial, state: "expired" },
      now,
    ),
    null,
  );
});
