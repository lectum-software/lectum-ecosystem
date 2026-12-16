import assert from "node:assert/strict";
import { test } from "node:test";
import type { professional_referral_registration } from "@/external/generated/prisma/client";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";
import { projectReferralTrialEntitlement } from "./entitlement";
import { REFERRAL_DAY_MS } from "./trial-policy";

test("only activated, scoped, provider-aligned referral trial grants access", () => {
  const start = new Date("2026-12-15T12:00:00Z");
  const end = new Date(start.getTime() + 30 * REFERRAL_DAY_MS);
  const local = {
    id: "local",
    psychologist_id: "recipient",
    status: "ativa",
    collection_policy: "manual_credit_v1",
  };
  const trial = {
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
    gatewayStatus: "trialing",
    localSubscriptionId: "local",
    mode: "test",
    accountId: "acct_test",
    trialEnd: end,
    cancelAtPeriodEnd: false,
  } as StripeCanonicalSubscription;
  assert.deepEqual(projectReferralTrialEntitlement(local, remote, trial, start), {
    status: "ativa",
    currentPeriodEnd: end,
  });
  for (const patch of [
    { state: "activating" },
    { state: "pending_validation" },
    { validation_reference: null },
    { recipient_id: "other" },
    { account_id: "other" },
    { mode: "live" },
    { trial_ends_at: new Date(end.getTime() + 1000) },
  ])
    assert.equal(
      projectReferralTrialEntitlement(local, remote, { ...trial, ...patch }, start),
      null,
    );
  assert.equal(projectReferralTrialEntitlement(local, remote, trial, end), null);
  assert.equal(
    projectReferralTrialEntitlement(local, remote, trial, new Date(start.getTime() - 1)),
    null,
  );
  assert.equal(
    projectReferralTrialEntitlement(local, { ...remote, trialEnd: null }, trial, start),
    null,
  );
  assert.deepEqual(
    projectReferralTrialEntitlement(local, { ...remote, gatewayStatus: "canceled" }, trial, start),
    { status: "cancelada", currentPeriodEnd: end },
  );
  assert.deepEqual(
    projectReferralTrialEntitlement(
      { ...local, collection_policy: "manual_credit_cancel_requested_v1" },
      remote,
      trial,
      start,
    ),
    { status: "cancelada", currentPeriodEnd: end },
  );
});
