import assert from "node:assert/strict";
import test from "node:test";
import {
  canIssueReferralCode,
  canReceiveReferralTrial,
  canStartReferralTrial,
  qualifiesForReferralReward,
} from "./eligibility";

test("only a paid monthly subscriber with active renewal can issue a code", () => {
  const eligible = {
    source: "paid" as const,
    monthly: true,
    hasConfirmedCashPayment: true,
    renewalActive: true,
    overdue: false,
    introductoryTrial: false,
  };
  assert.equal(canIssueReferralCode(eligible), true);
  for (const override of [
    { source: "courtesy" as const },
    { source: "free" as const },
    { monthly: false },
    { hasConfirmedCashPayment: false },
    { renewalActive: false },
    { overdue: true },
    { introductoryTrial: true },
  ])
    assert.equal(canIssueReferralCode({ ...eligible, ...override }), false);
});

test("first upgrade is eligible but self referral and reused benefits are not", () => {
  const eligible = {
    samePersonAsReferrer: false,
    hasEverPaidSubscription: false,
    hasEverUsedReferralTrial: false,
    courtesy: false,
  };
  assert.equal(canReceiveReferralTrial(eligible), true);
  for (const field of Object.keys(eligible)) {
    assert.equal(canReceiveReferralTrial({ ...eligible, [field]: true }), false);
  }
});

test("API and manual approvals use identical activation prerequisites", () => {
  const ready = {
    registrationComplete: true,
    cardSetupConfirmed: true,
    trialAlreadyStarted: false,
    cancelledBeforeActivation: false,
  };
  for (const validation of ["api_approved", "admin_approved"] as const) {
    assert.equal(canStartReferralTrial({ ...ready, validation }), true);
    for (const override of [
      { registrationComplete: false },
      { cardSetupConfirmed: false },
      { trialAlreadyStarted: true },
      { cancelledBeforeActivation: true },
    ])
      assert.equal(canStartReferralTrial({ ...ready, validation, ...override }), false);
  }
  for (const validation of ["pending", "rejected"] as const) {
    assert.equal(canStartReferralTrial({ ...ready, validation }), false);
  }
});

const start = new Date("2026-12-15T12:00:00Z");
const atDay = (days: number) => new Date(start.getTime() + days * 86_400_000);
const confirmed = {
  trialStartedAt: start,
  firstCashPaymentConfirmedAt: atDay(30),
  canonicalPaymentVerified: true,
  cashAmountCents: 2990,
  coveredByReferral: false,
  creditAlreadyGranted: false,
};

test("reward requires real verified cash, never a zero invoice or another referral", () => {
  assert.equal(qualifiesForReferralReward(confirmed), true);
  for (const override of [
    { cashAmountCents: 0 },
    { cashAmountCents: -1 },
    { cashAmountCents: 0.5 },
    { cashAmountCents: Number.NaN },
    { canonicalPaymentVerified: false },
    { coveredByReferral: true },
    { creditAlreadyGranted: true },
  ])
    assert.equal(qualifiesForReferralReward({ ...confirmed, ...override }), false);
});

test("qualification uses payment occurrence time and a bounded 90 day window", () => {
  for (const [days, expected] of [
    [29, false],
    [30, true],
    [89, true],
    [90, true],
    [91, false],
    [730, false],
  ] as const) {
    assert.equal(
      qualifiesForReferralReward({ ...confirmed, firstCashPaymentConfirmedAt: atDay(days) }),
      expected,
    );
  }
  assert.equal(
    qualifiesForReferralReward({ ...confirmed, trialStartedAt: new Date("invalid") }),
    false,
  );
  assert.equal(
    qualifiesForReferralReward({ ...confirmed, firstCashPaymentConfirmedAt: new Date("invalid") }),
    false,
  );
});
