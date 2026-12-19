import assert from "node:assert/strict";
import test from "node:test";
import { canCloseUnstartedReferral } from "./referral-cancellation-policy";

type Operation = Parameters<typeof canCloseUnstartedReferral>[0];
type Subscription = NonNullable<Parameters<typeof canCloseUnstartedReferral>[1]>;
type Registration = NonNullable<Parameters<typeof canCloseUnstartedReferral>[2]>;
const operation = () =>
  ({
    id: "operation",
    psychologist_id: "profile",
    subscription_id: "subscription",
    gateway: "stripe",
    mode: "test",
    account_id: "account",
    kind: "checkout",
    intent: "subscription",
    referral_selection: {},
    state: "review_required",
    last_error_code: "checkout_resume_unresolved",
  }) as Operation;
const local = () =>
  ({
    id: "subscription",
    psychologist_id: "profile",
    gateway: "stripe",
    gateway_mode: "test",
    gateway_account_id: "account",
    status: "inativa",
    collection_policy: "manual_credit_v1",
    deleted: false,
  }) as Subscription;
const registration = () =>
  ({
    subscription_id: "subscription",
    recipient_id: "profile",
    gateway: "stripe",
    mode: "test",
    account_id: "account",
    state: "pending_validation",
  }) as Registration;

test("abandoned referral setup is cancellable before identity validation, including failed resume", () => {
  assert.equal(canCloseUnstartedReferral(operation(), local(), null), true);
  assert.equal(canCloseUnstartedReferral(operation(), local(), registration()), true);
  for (const state of ["reserved", "creating", "requires_confirmation", "processing"])
    assert.equal(
      canCloseUnstartedReferral({ ...operation(), state, last_error_code: null }, local(), null),
      true,
    );
  assert.equal(
    canCloseUnstartedReferral(
      { ...operation(), state: "processing", last_error_code: "referral_pending_validation" },
      local(),
      null,
    ),
    true,
  );
});

test("financial references, live workers, ordinary checkout and unknown states stay blocked", () => {
  for (const change of [
    { provider_subscription_id: "remote" },
    { provider_intent_id: "payment" },
    { provider_invoice_id: "invoice" },
    { referral_selection: null },
    { lease_until: new Date(Date.now() + 60_000) },
    { kind: "collection" },
    { gateway: "mercadopago" },
    { intent: "courtesy_renewal" },
    { state: "complete" },
    { last_error_code: "unknown" },
  ])
    assert.equal(canCloseUnstartedReferral({ ...operation(), ...change }, local(), null), false);
});

test("activation marker, mismatched identity and subscription entitlement prevent cancellation", () => {
  for (const change of [
    { state: "activating" },
    { state: "trial" },
    { state: "cancelled" },
    { trial_started_at: new Date() },
    { trial_ends_at: new Date() },
    { recipient_id: "other" },
    { account_id: "other" },
    { mode: "live" },
  ])
    assert.equal(
      canCloseUnstartedReferral(operation(), local(), { ...registration(), ...change }),
      false,
    );
  for (const change of [
    { gateway_subscription_id: "remote" },
    { status: "ativa" },
    { status: "inadimplente" },
    { current_period_end: new Date() },
    { collection_policy: "legacy" },
    { deleted: true },
    { psychologist_id: "other" },
    { gateway_account_id: "other" },
  ])
    assert.equal(canCloseUnstartedReferral(operation(), { ...local(), ...change }, null), false);
});
