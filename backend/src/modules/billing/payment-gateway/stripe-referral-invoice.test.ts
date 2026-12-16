import assert from "node:assert/strict";
import { test } from "node:test";
import type Stripe from "stripe";
import { StripeGatewayError } from "./stripe-error";
import {
  assertUnattemptedReferralPayment,
  type ReferralInvoiceScope,
} from "./stripe-referral-invoice";

const identity = { mode: "test" as const, accountId: "acct_referral" };
const scope: ReferralInvoiceScope = {
  applicationId: "referral-application",
  localSubscriptionId: "local-subscription",
  subscriptionId: "sub_referral",
  customerId: "cus_referral",
  invoiceId: "in_referral",
  priceId: "price_referral",
  amountCents: 2990,
  periodStart: new Date("2026-01-01Z"),
  periodEnd: new Date("2026-02-01Z"),
};
const payment = {
  livemode: false,
  is_default: true,
  status: "open",
  amount_paid: null,
  amount_requested: 2990,
  currency: "brl",
  invoice: scope.invoiceId,
  status_transitions: { paid_at: null, canceled_at: null },
  payment: { type: "payment_intent", payment_intent: "pi_referral" },
} as Stripe.InvoicePayment;
const intent = {
  id: "pi_referral",
  livemode: false,
  customer: scope.customerId,
  currency: "brl",
  amount: 2990,
  amount_received: 0,
  amount_capturable: 0,
  latest_charge: null,
  last_payment_error: null,
  next_action: null,
  status: "requires_payment_method",
} as Stripe.PaymentIntent;

test("referral coverage accepts only the default unattempted invoice intent", () => {
  assert.doesNotThrow(() => assertUnattemptedReferralPayment(payment, intent, identity, scope));
  assert.doesNotThrow(() =>
    assertUnattemptedReferralPayment(
      payment,
      { ...intent, status: "requires_confirmation" },
      identity,
      scope,
    ),
  );
});

test("referral coverage rejects money movement, foreign scope and uncertain payment state", () => {
  const intentChanges: Partial<Stripe.PaymentIntent>[] = [
    { status: "processing" },
    { status: "succeeded" },
    { status: "requires_capture" },
    { status: "requires_action" },
    { status: "canceled" },
    { amount_received: 1 },
    { amount_capturable: 1 },
    { latest_charge: "ch_attempted" },
    { customer: "cus_other" },
    { amount: 1 },
    { currency: "usd" },
    { livemode: true },
    { id: "pi_other" },
    { last_payment_error: { type: "card_error" } },
    { next_action: { type: "redirect_to_url" } },
  ];
  for (const change of intentChanges)
    assert.throws(
      () => assertUnattemptedReferralPayment(payment, { ...intent, ...change }, identity, scope),
      StripeGatewayError,
    );
  const paymentChanges: Partial<Stripe.InvoicePayment>[] = [
    { is_default: false },
    { status: "paid" },
    { status: "canceled" },
    { amount_paid: 0 },
    { amount_paid: 2990 },
    { amount_requested: 1 },
    { invoice: "in_other" },
    { currency: "usd" },
    { livemode: true },
    { status_transitions: { paid_at: 1, canceled_at: null } },
    { payment: { type: "charge", charge: "ch_other" } },
  ];
  for (const change of paymentChanges)
    assert.throws(
      () => assertUnattemptedReferralPayment({ ...payment, ...change }, intent, identity, scope),
      StripeGatewayError,
    );
});
