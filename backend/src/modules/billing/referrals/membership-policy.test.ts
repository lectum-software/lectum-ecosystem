import assert from "node:assert/strict";
import { test } from "node:test";
import type { professional_referral_application } from "@/external/generated/prisma/client";
import {
  eligibleStripeReferrer,
  type ReferralContract,
  type ReferralMembershipEvidence,
} from "./membership-policy";

const now = new Date("2026-12-15T12:00:00Z");
const start = new Date("2026-12-01T00:00:00Z");
const end = new Date("2027-01-01T00:00:00Z");
const local: ReferralContract = {
  id: "old-contract",
  psychologist_id: "owner",
  deleted: false,
  source: "stripe",
  status: "ativa",
  gateway: "stripe",
  gateway_mode: "test",
  gateway_account_id: "acct_test",
  gateway_subscription_id: "sub_old",
  contracted_amount_cents: 1990,
  contracted_currency: "BRL",
  contracted_interval: "month",
  contracted_interval_count: 1,
  collection_policy: null,
  current_period_end: end,
};
const evidence: ReferralMembershipEvidence = {
  identity: { accountId: "acct_test", mode: "test" },
  customerId: "cus_old",
  priceId: "price_old",
  observedAt: now,
  receipt: null,
  remote: {
    accountId: "acct_test",
    mode: "test",
    subscriptionId: "sub_old",
    customerId: "cus_old",
    localSubscriptionId: local.id,
    attemptId: null,
    priceId: "price_old",
    amountCents: 1990,
    currency: "BRL",
    interval: "month",
    status: "ativa",
    gatewayStatus: "active",
    currentPeriodStart: start,
    currentPeriodEnd: end,
    cancelAtPeriodEnd: false,
    trialEnd: null,
    defaultPaymentMethodId: "pm_old",
    latestInvoiceId: "in_old",
    latestInvoicePaid: true,
    latestInvoiceAmountPaid: 1990,
    latestInvoicePaidAt: start,
    latestInvoicePaymentPaidAt: start,
    latestInvoicePeriodStart: start,
    latestInvoicePeriodEnd: end,
    latestInvoicePaymentVerified: true,
    latestInvoiceRefundedCents: 0,
    latestInvoiceDisputed: false,
  },
};

test("existing Stripe contracts qualify at their original price without a new checkout", () => {
  assert.equal(eligibleStripeReferrer(local, evidence, null, now), true);
  for (const patch of [
    { source: "admin_grant" },
    { gateway: "mercadopago" },
    { status: "cancelada" },
    { status: "inadimplente" },
    { status: "inativa" },
    { deleted: true },
    { contracted_interval: "year" },
    { contracted_interval_count: 12 },
    { contracted_amount_cents: 2990 },
    { gateway_account_id: "acct_other" },
    { gateway_mode: "live" },
    { gateway_subscription_id: "sub_other" },
    { collection_policy: "manual_credit_cancel_requested_v1" },
    { current_period_end: now },
  ])
    assert.equal(
      eligibleStripeReferrer({ ...local, ...patch }, evidence, null, now),
      false,
      JSON.stringify(patch),
    );
});

test("fresh canonical evidence rejects cancellation, missing payment and cross-account data", () => {
  for (const patch of [
    { cancelAtPeriodEnd: true },
    { gatewayStatus: "trialing" },
    { gatewayStatus: "past_due" },
    { gatewayStatus: "canceled" },
    { latestInvoiceAmountPaid: 0 },
    { latestInvoicePaymentVerified: false },
    { latestInvoiceDisputed: true },
    { latestInvoiceRefundedCents: 1 },
    { customerId: "cus_other" },
    { priceId: "price_other" },
    { localSubscriptionId: "other-local" },
    { accountId: "acct_other" },
    { trialEnd: end },
    { latestInvoicePaymentPaidAt: end },
  ])
    assert.equal(
      eligibleStripeReferrer(
        local,
        { ...evidence, remote: { ...evidence.remote, ...patch } },
        null,
        now,
      ),
      false,
      JSON.stringify(patch),
    );
  for (const observedAt of [new Date(now.getTime() - 30_001), end, new Date(Number.NaN)]) {
    assert.equal(eligibleStripeReferrer(local, { ...evidence, observedAt }, null, now), false);
  }
});

test("covered cycles require both an actual historical payment and applied scoped coverage", () => {
  const covered: ReferralMembershipEvidence = {
    ...evidence,
    remote: {
      ...evidence.remote,
      latestInvoiceId: "in_covered",
      latestInvoiceAmountPaid: 0,
      latestInvoicePaymentVerified: false,
      latestInvoicePaid: false,
    },
    receipt: {
      accountId: "acct_test",
      mode: "test",
      localSubscriptionId: local.id,
      subscriptionId: "sub_old",
      customerId: "cus_old",
      priceId: "price_old",
      invoiceId: "in_old",
      invoicePaymentId: "inpay_old",
      paymentIntentId: "pi_old",
      chargeId: "ch_old",
      currency: "BRL",
      amountCents: 1990,
      paidAt: new Date("2026-11-01T00:00:00Z"),
      invoicePaidAt: new Date("2026-11-01T00:00:00Z"),
      periodStart: new Date("2026-11-01T00:00:00Z"),
      periodEnd: start,
      currentState: "paid",
      refundedCents: 0,
      disputeStatus: "none",
    },
  };
  const coverage: professional_referral_application = {
    id: "application",
    credit_id: "credit",
    owner_id: "owner",
    subscription_id: local.id,
    period_start: start,
    period_end: end,
    gateway: "stripe",
    mode: "test",
    account_id: "acct_test",
    invoice_id: "in_covered",
    state: "applied",
    charged_cents: 0,
    reserved_at: start,
    applied_at: start,
    updated_at: start,
  };
  assert.equal(eligibleStripeReferrer(local, covered, coverage, now), true);
  assert.equal(eligibleStripeReferrer(local, covered, null, now), false);
  assert.equal(eligibleStripeReferrer(local, { ...covered, receipt: null }, coverage, now), false);
  for (const patch of [
    { state: "reserved" },
    { charged_cents: 1 },
    { owner_id: "other" },
    { invoice_id: "other" },
    { account_id: "other" },
    { applied_at: null },
    { period_end: now },
  ]) {
    assert.equal(eligibleStripeReferrer(local, covered, { ...coverage, ...patch }, now), false);
  }
  for (const patch of [
    { refundedCents: 1990 },
    { currentState: "refunded" as const },
    { customerId: "other" },
  ]) {
    assert.equal(
      eligibleStripeReferrer(
        local,
        { ...covered, receipt: { ...covered.receipt!, ...patch } },
        coverage,
        now,
      ),
      false,
    );
  }
});
