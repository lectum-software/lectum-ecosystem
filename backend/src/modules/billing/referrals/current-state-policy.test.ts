import assert from "node:assert/strict";
import test from "node:test";
import { resolveReferralState } from "./current-state-policy";

const now = new Date("2026-12-19T12:00:00Z");
const future = new Date("2027-01-10T12:00:00Z");
const input: Parameters<typeof resolveReferralState>[0] = {
  registration: null,
  operation: {
    state: "processing",
    last_error_code: null,
    provider_payment_method_id: "confirmed",
  },
  subscription: null,
  endedByAdmin: false,
  addressReady: true,
  whatsappReady: true,
  approved: true,
};
const trial = {
  ...input,
  registration: {
    state: "trial",
    trial_started_at: new Date("2026-12-11T12:00:00Z"),
    trial_ends_at: future,
  },
  subscription: { status: "ativa", gateway_subscription_id: "remote", current_period_end: future },
};

test("onboarding exposes a single next step without granting trial access", () => {
  assert.equal(resolveReferralState({ ...input, operation: null }, now), "card");
  assert.equal(
    resolveReferralState(
      { ...input, addressReady: false, whatsappReady: false, approved: false },
      now,
    ),
    "address",
  );
  assert.equal(
    resolveReferralState({ ...input, whatsappReady: false, approved: false }, now),
    "whatsapp",
  );
  assert.equal(resolveReferralState({ ...input, approved: false }, now), "registry");
  assert.equal(resolveReferralState(input, now), "processing");
});
test("review is not presented as activation in progress or as an active trial", () => {
  assert.equal(
    resolveReferralState(
      { ...input, operation: { ...input.operation!, state: "review_required" } },
      now,
    ),
    "review",
  );
  assert.equal(
    resolveReferralState(
      { ...trial, registration: { ...trial.registration, state: "activating" } },
      now,
    ),
    "processing",
  );
  assert.notEqual(resolveReferralState({ ...trial, subscription: null }, now), "active");
});
test("canceling renewal preserves a confirmed trial until its end", () => {
  assert.equal(resolveReferralState(trial, now), "active");
  const cancelled = {
    ...trial,
    registration: { ...trial.registration, state: "cancelled" },
    subscription: { ...trial.subscription, status: "cancelada" },
  };
  assert.equal(resolveReferralState(cancelled, now), "active_no_renewal");
  assert.equal(resolveReferralState(cancelled, future), "ended");
  assert.equal(resolveReferralState({ ...cancelled, endedByAdmin: true }, now), "ended_by_admin");
});
test("terminal and paid states leave the trial screen", () => {
  assert.equal(
    resolveReferralState(
      {
        ...input,
        operation: { ...input.operation!, last_error_code: "referral_checkout_cancelled" },
      },
      now,
    ),
    "cancelled",
  );
  assert.equal(
    resolveReferralState(
      { ...trial, registration: { ...trial.registration, state: "qualified" } },
      now,
    ),
    "converted",
  );
  assert.equal(resolveReferralState(trial, future), "payment_review");
  assert.equal(
    resolveReferralState(
      {
        ...trial,
        subscription: {
          ...trial.subscription,
          current_period_end: new Date("2027-02-10T12:00:00Z"),
        },
      },
      future,
    ),
    "converted",
  );
});
