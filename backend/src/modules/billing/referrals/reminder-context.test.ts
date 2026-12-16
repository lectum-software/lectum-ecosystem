import assert from "node:assert/strict";
import test from "node:test";
import type { professional_referral_registration } from "@/external/generated/prisma/client";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";
import type { FinancialTarget } from "../stripe/financial-ledger/repository";
import { referralReminderMatches } from "./reminder-context";
import { REFERRAL_DAY_MS as day } from "./trial-policy";

const start = new Date("2026-01-01T12:00:00Z");
const at = (days: number) => new Date(start.getTime() + days * day);
const registration = {
  state: "trial",
  gateway: "stripe",
  mode: "test",
  account_id: "acct_test",
  subscription_id: "local",
  recipient_id: "profile",
  trial_started_at: start,
  trial_ends_at: at(30),
  qualification_ends_at: at(90),
  validation_source: "admin_approved",
  validation_reference: "approval",
} as professional_referral_registration;
const target: FinancialTarget = {
  subscriptionId: "local",
  psychologistId: "profile",
  userId: "user",
  priceVersionId: "version",
  provider: {
    subscriptionId: "sub_test",
    localSubscriptionId: "local",
    customerId: "cus_test",
    priceId: "price_test",
    amountCents: 4990,
  },
};
const remote = {
  mode: "test",
  accountId: "acct_test",
  subscriptionId: "sub_test",
  localSubscriptionId: "local",
  customerId: "cus_test",
  priceId: "price_test",
  amountCents: 4990,
  currency: "BRL",
  interval: "month",
  gatewayStatus: "trialing",
  cancelAtPeriodEnd: false,
  trialEnd: at(30),
  defaultPaymentMethodId: "pm_test",
  latestInvoiceAmountPaid: 0,
} as StripeCanonicalSubscription;

test("first-charge reminder requires a scoped renewable trial and its contracted amount", () => {
  assert.equal(referralReminderMatches(registration, target, remote, at(27)), true);
  assert.equal(referralReminderMatches(registration, target, remote, at(26)), false);
  assert.equal(referralReminderMatches(registration, target, remote, at(30)), false);
  for (const patch of [
    { cancelAtPeriodEnd: true },
    { gatewayStatus: "canceled" },
    { gatewayStatus: "active" },
    { subscriptionId: "other" },
    { localSubscriptionId: "other" },
    { customerId: "other" },
    { priceId: "other" },
    { amountCents: 5000 },
    { amountCents: 0 },
    { mode: "live" as const },
    { accountId: "other" },
    { defaultPaymentMethodId: null },
    { latestInvoiceAmountPaid: 4990 },
    { trialEnd: at(31) },
  ])
    assert.equal(
      referralReminderMatches(registration, target, { ...remote, ...patch }, at(28)),
      false,
    );
  for (const patch of [
    { state: "qualified" },
    { state: "cancelled" },
    { state: "pending_validation" },
    { recipient_id: "other" },
    { validation_reference: null },
  ])
    assert.equal(
      referralReminderMatches({ ...registration, ...patch }, target, remote, at(28)),
      false,
    );
});
