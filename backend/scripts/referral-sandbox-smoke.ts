import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";
import Stripe from "stripe";
import { StripeGatewayError } from "../src/modules/billing/payment-gateway/stripe-error";
import { voidReferralInvoice } from "../src/modules/billing/payment-gateway/stripe-referral-invoice";

// Explicit opt-in; this script never reads the application's production env.
async function main() {
  assert.equal(process.env.LECTUM_REFERRAL_SANDBOX_SMOKE, "1");
  const env = parseEnv(
    readFileSync(new URL("../../out/referral-sandbox/.env.local", import.meta.url), "utf8"),
  );
  assert.match(env.STRIPE_SECRET_KEY, /^(sk|rk)_test_/);
  const withDatabase = process.env.LECTUM_REFERRAL_DB_SMOKE === "1";
  if (withDatabase) {
    assert.match(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, /^pk_test_/);
    Object.assign(process.env, {
      NODE_ENV: "test",
      BASE: "http://127.0.0.1:55440",
      DATABASE_URL: "postgresql://postgres@127.0.0.1:55439/lectum_referral_test",
      JWT_SECRET_KEY: randomUUID(),
      STRIPE_ENV: "test",
      STRIPE_ACCOUNT_ID: "acct_1Uct1DGbqOEIkRNH",
      STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY,
      STRIPE_PUBLISHABLE_KEY: env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
      BILLING_REFERRALS_ENABLED: "true",
      BILLING_STRIPE_COLLECTION_ENABLED: "true",
    });
  }
  const client = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-10-28.endive",
    maxNetworkRetries: 0,
    timeout: 15000,
  });
  const account = await client.accounts.retrieve();
  assert.equal(account.id, "acct_1Uct1DGbqOEIkRNH");
  const prices = await client.prices.list({ active: true, type: "recurring", limit: 100 });
  const price = prices.data.find(
    (p) =>
      !p.livemode &&
      p.currency === "brl" &&
      p.recurring?.interval === "month" &&
      p.recurring.interval_count === 1 &&
      p.billing_scheme === "per_unit" &&
      p.unit_amount &&
      p.unit_amount > 0,
  );
  assert.ok(price?.unit_amount, "A monthly BRL sandbox price is required");
  const run = randomUUID();
  const now = Math.floor(Date.now() / 1000) - (withDatabase ? 31 * 86400 : 0);
  const clock = await client.testHelpers.testClocks.create({
    frozen_time: now,
    name: `referral-smoke-${run}`,
  });
  let stage = "create_subscription";
  try {
    const customer = await client.customers.create({
      test_clock: clock.id,
      metadata: { referral_smoke: run },
    });
    const localId = randomUUID();
    const subscription = await client.subscriptions.create({
      customer: customer.id,
      items: [{ price: price.id }],
      trial_end: now + 30 * 86400,
      trial_settings: { end_behavior: { missing_payment_method: "create_invoice" } },
      payment_settings: { payment_method_types: ["card"] },
      metadata: {
        lectum_subscription_id: localId,
        lectum_attempt_id: run,
        lectum_collection_policy: "manual_credit_v1",
      },
    });
    await client.subscriptions.update(subscription.id, {
      pause_collection: { behavior: "keep_as_draft" },
    });
    stage = "advance_30_days";
    await client.testHelpers.testClocks.advance(clock.id, { frozen_time: now + 30 * 86400 + 60 });
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      const current = await client.testHelpers.testClocks.retrieve(clock.id);
      if (current.status === "ready") {
        ready = true;
        break;
      }
      assert.equal(current.status, "advancing");
      await delay(2000);
    }
    assert.ok(ready, "Test clock timed out");
    const invoices = await client.invoices.list({ subscription: subscription.id, limit: 10 });
    assert.equal(invoices.has_more, false);
    assert.ok(invoices.data.every((i) => i.amount_paid === 0 && !i.livemode));
    const invoice = invoices.data.find(
      (i) => i.total === price.unit_amount && i.status === "draft",
    );
    assert.ok(invoice, "Expected a full-price held renewal invoice");
    const period = invoice.lines.data[0].period;
    const scope = {
      applicationId: randomUUID(),
      localSubscriptionId: localId,
      subscriptionId: subscription.id,
      customerId: customer.id,
      invoiceId: invoice.id,
      priceId: price.id,
      amountCents: price.unit_amount,
      periodStart: new Date(period.start * 1000),
      periodEnd: new Date(period.end * 1000),
    };
    stage = "cover_invoice";
    if (withDatabase) {
      stage = "collect_with_database";
      const { exerciseReferralCollector } = await import("./referral-collection-sandbox");
      scope.applicationId = await exerciseReferralCollector(
        scope,
        typeof price.product === "string" ? price.product : price.product.id,
      );
      stage = "replay_gateway_proof";
    }
    const identity = { mode: "test" as const, accountId: account.id };
    const key = (action: string) => `${run}:${action}`;
    const proof = await voidReferralInvoice(client, identity, scope, key).catch(async (error) => {
      const observed = await client.invoices.retrieve(invoice.id);
      const payments = await client.invoicePayments.list({ invoice: invoice.id, limit: 10 });
      console.log(
        JSON.stringify({
          invoiceStatus: observed.status,
          total: observed.total,
          due: observed.amount_due,
          remaining: observed.amount_remaining,
          paid: observed.amount_paid,
          autoAdvance: observed.auto_advance,
          paymentStates: payments.data.map((p) => ({
            status: p.status,
            isDefault: p.is_default,
            type: p.payment.type,
          })),
          failure: error instanceof StripeGatewayError ? error.kind : "provider_error",
        }),
      );
      throw error;
    });
    assert.equal(proof.voided, true);
    assert.equal(proof.amountPaid, 0);
    stage = "replay_coverage";
    assert.deepEqual(await voidReferralInvoice(client, identity, scope, key), proof);
    const after = await client.invoices.retrieve(invoice.id);
    assert.equal(after.status, "void");
    assert.equal(after.amount_paid, 0);
    stage = "recover_after_cancellation";
    await client.subscriptions.cancel(subscription.id, { invoice_now: false, prorate: false });
    assert.deepEqual(await voidReferralInvoice(client, identity, scope, key), proof);
    assert.equal((await client.subscriptions.retrieve(subscription.id)).status, "canceled");
    if (withDatabase) {
      stage = "apply_credit_after_cancellation";
      const { exerciseReferralCollector } = await import("./referral-collection-sandbox");
      await exerciseReferralCollector(
        scope,
        typeof price.product === "string" ? price.product : price.product.id,
        true,
      );
      const invoicesAfterCredit = await client.invoices.list({
        subscription: subscription.id,
        limit: 10,
      });
      assert.equal(invoicesAfterCredit.data.length, invoices.data.length);
      assert.ok(invoicesAfterCredit.data.every((value) => value.amount_paid === 0));
    }
    console.log(
      JSON.stringify({
        sandbox: true,
        trialDays: 30,
        coveredInvoice: true,
        replaySafe: true,
        cancellationPreserved: true,
        charged: 0,
      }),
    );
  } catch (error) {
    console.error(JSON.stringify({ stage, type: error instanceof Error ? error.name : "unknown" }));
    throw error;
  } finally {
    await client.testHelpers.testClocks.del(clock.id);
    console.log(JSON.stringify({ sandboxResourcesRemoved: true }));
  }
}

main().catch(() => {
  process.exitCode = 1;
});
