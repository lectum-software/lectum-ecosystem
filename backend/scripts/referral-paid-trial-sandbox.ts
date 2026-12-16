import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import type Stripe from "stripe";

export async function exercisePaidReferralTrial(input: {
  client: Stripe;
  clockId: string;
  remoteId: string;
  localId: string;
  registrationId: string;
  trialEnd: number;
  amountCents: number;
  ownerId: string;
}) {
  assert.equal(process.env.LECTUM_REFERRAL_PAID_TRIAL_SMOKE, "1");
  assert.equal(process.env.STRIPE_ENV, "test");
  assert.equal(process.env.STRIPE_ACCOUNT_ID, "acct_1Uct1DGbqOEIkRNH");
  assert.equal(
    process.env.DATABASE_URL,
    "postgresql://postgres@127.0.0.1:55439/lectum_referral_test",
  );
  const { default: db } = await import("../src/infra/database/prisma");
  const { collectStripeInvoice } = await import("../src/modules/billing/stripe/collection-service");
  const { reconcileStripeFinancialLedger } = await import(
    "../src/modules/billing/stripe/financial-ledger/service"
  );
  await input.client.testHelpers.testClocks.advance(input.clockId, {
    frozen_time: input.trialEnd + 60,
  });
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    const clock = await input.client.testHelpers.testClocks.retrieve(input.clockId);
    if (clock.status === "ready") {
      ready = true;
      break;
    }
    assert.equal(clock.status, "advancing");
    await delay(2000);
  }
  assert.ok(ready, "Test clock timed out");
  const before = await input.client.invoices.list({ subscription: input.remoteId, limit: 100 });
  assert.equal(before.has_more, false);
  assert.ok(before.data.every((row) => !row.livemode && row.amount_paid === 0));
  const invoice = before.data.find(
    (row) => row.status === "draft" && row.total === input.amountCents,
  );
  assert.ok(invoice, "Full-price renewal invoice required");
  console.log(JSON.stringify({ sandbox: true, step: "renewal_invoice_ready" }));
  assert.equal(
    await db.professional_referral_credit.count({
      where: { registration_id: input.registrationId },
    }),
    0,
  );
  const request = {
    localSubscriptionId: input.localId,
    invoiceId: invoice.id,
    allowConfirmation: true,
  };
  const collection = await collectStripeInvoice(request);
  console.log(
    JSON.stringify({ sandbox: true, step: "collection_result", state: collection.state }),
  );
  assert.equal(collection.state, "complete");
  assert.ok(collection.operationId);
  const paid = await input.client.invoices.retrieve(invoice.id);
  assert.equal(paid.status, "paid");
  assert.equal(paid.amount_paid, input.amountCents);
  const options = {
    subscriptionId: input.localId,
    mode: "test" as const,
    accountId: "acct_1Uct1DGbqOEIkRNH",
    apply: true,
    confirm: "test" as const,
    refresh: true,
    maxPages: 5,
  };
  const ledger = await reconcileStripeFinancialLedger(options);
  console.log(
    JSON.stringify({
      sandbox: true,
      step: "ledger_result",
      state: ledger.state,
      receipts: ledger.receipts_read,
    }),
  );
  assert.equal(ledger.state, "complete");
  const credit = await db.professional_referral_credit.findUniqueOrThrow({
    where: { registration_id: input.registrationId },
  });
  assert.equal(credit.owner_id, input.ownerId);
  const receipt = await db.billing_financial_receipt.findUniqueOrThrow({
    where: { id: credit.receipt_id },
  });
  assert.equal(receipt.invoice_id, invoice.id);
  assert.equal(receipt.amount_paid_cents, input.amountCents);
  assert.equal((await collectStripeInvoice(request)).operationId, collection.operationId);
  await reconcileStripeFinancialLedger(options);
  assert.equal(
    await db.professional_referral_credit.count({
      where: { registration_id: input.registrationId },
    }),
    1,
  );
  assert.equal(
    await db.billing_operation.count({
      where: { subscription_id: input.localId, kind: "collection" },
    }),
    1,
  );
  console.log(
    JSON.stringify({
      sandbox: true,
      admissionSource: "fixture",
      firstCashPaymentConfirmed: true,
      rewardFromCanonicalReceipt: true,
      oneCreditAfterReplay: true,
      oneCollectionAfterReplay: true,
    }),
  );
}
