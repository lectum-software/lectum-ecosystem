import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type Stripe from "stripe";

export async function exerciseReferralReturn(input: {
  client: Stripe;
  clockId: string;
  originalId: string;
  registrationId: string;
  customerId: string;
  trialEnd: number;
}) {
  assert.equal(process.env.LECTUM_REFERRAL_RETURN_SMOKE, "1");
  assert.equal(process.env.STRIPE_ENV, "test");
  assert.equal(process.env.STRIPE_ACCOUNT_ID, "acct_1Uct1DGbqOEIkRNH");
  assert.equal(
    process.env.DATABASE_URL,
    "postgresql://postgres@127.0.0.1:55439/lectum_referral_test",
  );
  const { default: db } = await import("../src/infra/database/prisma");
  const { getStripeGateway } = await import("../src/modules/billing/payment-gateway");
  const { confirmStripeCheckout } = await import("../src/modules/billing/stripe/checkout-service");
  const { reconcileStripeFinancialLedger } = await import(
    "../src/modules/billing/stripe/financial-ledger/service"
  );
  const gateway = getStripeGateway();
  await input.client.testHelpers.testClocks.advance(input.clockId, {
    frozen_time: input.trialEnd + 60,
  });
  let ready = false;
  for (let i = 0; i < 60; i++) {
    const clock = await input.client.testHelpers.testClocks.retrieve(input.clockId);
    if (clock.status === "ready") {
      ready = true;
      break;
    }
    assert.equal(clock.status, "advancing");
    await delay(2000);
  }
  assert.ok(ready);
  const original = await db.professional_subscription.findUniqueOrThrow({
    where: { id: input.originalId },
  });
  const registration = await db.professional_referral_registration.findUniqueOrThrow({
    where: { id: input.registrationId },
  });
  const customer = await db.billing_customer.findUniqueOrThrow({ where: { id: input.customerId } });
  assert.ok(customer.external_customer_id);
  assert.equal(
    (await gateway.getStripeSubscription(original.gateway_subscription_id!)).gatewayStatus,
    "canceled",
  );
  // Reservation is a local fixture; setup, enrollment, collection and reconciliation are real.
  const local = await db.professional_subscription.create({
    data: {
      psychologist_id: original.psychologist_id,
      plan_id: original.plan_id,
      source: "stripe",
      gateway: "stripe",
      gateway_mode: "test",
      gateway_account_id: customer.account_id,
      price_version_id: original.price_version_id,
      status: "inativa",
      collection_policy: "manual_credit_v1",
      contracted_amount_cents: original.contracted_amount_cents,
      contracted_currency: "BRL",
      contracted_interval: "month",
      contracted_interval_count: 1,
    },
  });
  const operation = await db.billing_operation.create({
    data: {
      gateway: "stripe",
      mode: "test",
      account_id: customer.account_id,
      user_id: customer.user_id,
      psychologist_id: original.psychologist_id,
      subscription_id: local.id,
      customer_id: customer.id,
      price_version_id: original.price_version_id,
      kind: "checkout",
      intent: "subscription",
      state: "reserved",
      request_key: randomUUID(),
    },
  });
  const waiting = await confirmStripeCheckout(customer.user_id, operation.id);
  assert.equal(waiting.operation.state, "requires_confirmation");
  const stored = await db.billing_operation.findUniqueOrThrow({ where: { id: operation.id } });
  assert.ok(stored.provider_setup_intent_id);
  const confirmed = await input.client.setupIntents.confirm(stored.provider_setup_intent_id, {
    payment_method: "pm_card_visa",
  });
  assert.equal(confirmed.status, "succeeded");
  assert.equal(typeof confirmed.payment_method, "string");
  const completed = await confirmStripeCheckout(customer.user_id, operation.id, {
    allowPayment: true,
  });
  assert.equal(completed.operation.state, "complete");
  const bound = await db.professional_subscription.findUniqueOrThrow({ where: { id: local.id } });
  const remote = await input.client.subscriptions.retrieve(bound.gateway_subscription_id!);
  assert.equal(remote.trial_end, null, "Returning checkout must not grant another trial");
  const invoices = await input.client.invoices.list({ subscription: remote.id, limit: 100 });
  assert.equal(invoices.has_more, false);
  assert.equal(
    invoices.data.filter((row) => row.amount_paid === original.contracted_amount_cents).length,
    1,
  );
  const reconcile = (subscriptionId: string) =>
    reconcileStripeFinancialLedger({
      subscriptionId,
      mode: "test",
      accountId: customer.account_id,
      apply: true,
      confirm: "test",
      refresh: true,
      maxPages: 5,
    });
  await reconcile(local.id);
  assert.equal(
    await db.professional_referral_credit.count({ where: { registration_id: registration.id } }),
    0,
  );
  await reconcile(original.id);
  const credit = await db.professional_referral_credit.findUniqueOrThrow({
    where: { registration_id: registration.id },
  });
  const receipt = await db.billing_financial_receipt.findUniqueOrThrow({
    where: { id: credit.receipt_id },
  });
  assert.equal(receipt.subscription_id, local.id);
  const saved = await db.professional_referral_registration.findUniqueOrThrow({
    where: { id: registration.id },
  });
  assert.equal(saved.subscription_id, original.id);
  assert.deepEqual(saved.trial_started_at, registration.trial_started_at);
  assert.deepEqual(saved.trial_ends_at, registration.trial_ends_at);
  assert.deepEqual(saved.qualification_ends_at, registration.qualification_ends_at);
  await confirmStripeCheckout(customer.user_id, operation.id, { allowPayment: true });
  await reconcile(local.id);
  await reconcile(original.id);
  assert.equal(
    await db.professional_referral_credit.count({ where: { registration_id: registration.id } }),
    1,
  );
  assert.equal(
    await db.billing_operation.count({ where: { subscription_id: local.id, kind: "collection" } }),
    1,
  );
  console.log(
    JSON.stringify({
      sandbox: true,
      admissionSource: "fixture",
      returnPaid: true,
      secondTrial: false,
      originalReferralPreserved: true,
      oneCreditAfterReplay: true,
    }),
  );
}
