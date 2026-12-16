import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import type { ReferralInvoiceScope } from "../src/modules/billing/payment-gateway/stripe-referral-invoice";

// Only the earned-credit input is a fixture. Collection, gateway and persistence are real.
export async function exerciseReferralCollector(
  scope: ReferralInvoiceScope,
  productId: string,
  cancelled = false,
) {
  assert.equal(process.env.LECTUM_REFERRAL_DB_SMOKE, "1");
  assert.equal(
    process.env.DATABASE_URL,
    "postgresql://postgres@127.0.0.1:55439/lectum_referral_test",
  );
  assert.equal(process.env.STRIPE_ACCOUNT_ID, "acct_1Uct1DGbqOEIkRNH");
  assert.equal(process.env.STRIPE_ENV, "test");
  const { default: db } = await import("../src/infra/database/prisma");
  const { collectStripeInvoice } = await import("../src/modules/billing/stripe/collection-service");
  const run = randomUUID();
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  const identity = { gateway: "stripe", mode: "test", account_id: process.env.STRIPE_ACCOUNT_ID };
  const users: string[] = [];
  const profiles: string[] = [];
  const subscriptions: string[] = [];
  let planId: string | undefined;
  let codeId: string | undefined;
  let registrationId: string | undefined;
  let receiptId: string | undefined;
  let creditId: string | undefined;
  try {
    for (const role of ["owner", "recipient"]) {
      const user = await db.user.create({
        data: {
          name: "Referral sandbox QA",
          email: `${run}-${role}@example.invalid`,
          role: "psicologo",
          active: true,
        },
      });
      users.push(user.id);
      const profile = await db.psychologist_profile.create({ data: { user_id: user.id } });
      profiles.push(profile.id);
    }
    const existingPrice = await db.billing_price_version.findFirst({
      where: {
        ...identity,
        external_price_id: scope.priceId,
      },
    });
    const plan = existingPrice
      ? { id: existingPrice.plan_id }
      : await db.subscription_plan.create({
          data: {
            slug: `referral-qa-${run}`,
            name: "Referral sandbox QA",
            price_cents: scope.amountCents,
          },
        });
    if (!existingPrice) planId = plan.id;
    const price =
      existingPrice ??
      (await db.billing_price_version.create({
        data: {
          ...identity,
          plan_id: plan.id,
          external_price_id: scope.priceId,
          external_product_id: productId,
          amount_cents: scope.amountCents,
          currency: "BRL",
          interval: "month",
        },
      }));
    assert.equal(price.amount_cents, scope.amountCents);
    assert.equal(price.currency, "BRL");
    assert.equal(price.interval, "month");
    await db.billing_customer.create({
      data: {
        ...identity,
        user_id: users[0],
        external_customer_id: scope.customerId,
        state: "ready",
      },
    });
    for (let index = 0; index < 2; index++) {
      const subscription = await db.professional_subscription.create({
        data: {
          id: index === 0 ? scope.localSubscriptionId : randomUUID(),
          psychologist_id: profiles[index],
          plan_id: plan.id,
          source: "stripe",
          status: "ativa",
          gateway: "stripe",
          gateway_mode: "test",
          gateway_account_id: identity.account_id,
          gateway_subscription_id:
            index === 0 ? scope.subscriptionId : `sub_fixture${run.replaceAll("-", "")}`,
          price_version_id: price.id,
          contracted_amount_cents: scope.amountCents,
          contracted_currency: "BRL",
          contracted_interval: "month",
          contracted_interval_count: 1,
          collection_policy: "manual_credit_v1",
        },
      });
      subscriptions.push(subscription.id);
    }
    const code = await db.professional_referral_code.create({
      data: { owner_id: profiles[0], code: run.replaceAll("-", "").slice(0, 16).toUpperCase() },
    });
    codeId = code.id;
    const registration = await db.professional_referral_registration.create({
      data: {
        ...identity,
        code_id: code.id,
        referrer_id: profiles[0],
        recipient_id: profiles[1],
        recipient_cpf_hash: hash(`${run}-cpf`),
        recipient_crp_hash: hash(`${run}-crp`),
        subscription_id: subscriptions[1],
        terms_version: "sandbox-fixture",
        accepted_at: new Date(),
        state: "qualified",
      },
    });
    registrationId = registration.id;
    const receipt = await db.billing_financial_receipt.create({
      data: {
        ...identity,
        subscription_id: subscriptions[1],
        psychologist_id: profiles[1],
        provider_subscription_id: `sub_fixture${run.replaceAll("-", "")}`,
        invoice_id: `in_fixture${run}`,
        invoice_payment_id: `inpay_fixture${run}`,
        payment_intent_id: `pi_fixture${run}`,
        charge_id: `ch_fixture${run}`,
        price_id: price.external_price_id,
        price_version_id: price.id,
        currency: "BRL",
        amount_paid_cents: scope.amountCents,
        paid_at: new Date(),
        invoice_paid_at: new Date(),
        period_start: scope.periodStart,
        period_end: scope.periodEnd,
        immutable_hash: hash(run),
        current_state: "paid",
        observed_at: new Date(),
      },
    });
    receiptId = receipt.id;
    const credit = await db.professional_referral_credit.create({
      data: {
        registration_id: registration.id,
        owner_id: profiles[0],
        receipt_id: receipt.id,
        granted_at: new Date(),
      },
    });
    creditId = credit.id;
    if (cancelled) {
      const { getStripeGateway } = await import("../src/modules/billing/payment-gateway");
      const { applyCancelledReferralCredit } = await import(
        "../src/modules/billing/referrals/cancelled-coverage"
      );
      await db.professional_subscription.update({
        where: { id: scope.localSubscriptionId },
        data: {
          status: "cancelada",
          collection_policy: "manual_credit_cancel_requested_v1",
        },
      });
      const gateway = getStripeGateway();
      const remote = await gateway.getStripeSubscription(scope.subscriptionId);
      assert.equal(remote.gatewayStatus, "canceled");
      process.env.BILLING_REFERRALS_ENABLED = "false";
      const apply = () =>
        applyCancelledReferralCredit({
          subscriptionId: scope.localSubscriptionId,
          remote,
          observedAt: new Date(),
        });
      const applied = await apply();
      assert.ok(applied);
      assert.equal(applied.invoice_id, null);
      assert.equal(applied.charged_cents, 0);
      assert.equal(applied.period_end.getTime() - applied.period_start.getTime(), 30 * 86400000);
      assert.equal(await apply(), null);
      assert.equal(
        await db.billing_operation.count({ where: { subscription_id: scope.localSubscriptionId } }),
        0,
      );
      assert.equal(
        (await gateway.getStripeSubscription(scope.subscriptionId)).gatewayStatus,
        "canceled",
      );
      console.log(
        JSON.stringify({
          cancelledCreditApplied: true,
          canonicalCancellation: true,
          charged: 0,
          replaySafe: true,
          creditSource: "temporary_fixture",
        }),
      );
      return applied.id;
    }
    const result = await collectStripeInvoice({
      userId: users[0],
      localSubscriptionId: scope.localSubscriptionId,
      invoiceId: scope.invoiceId,
      allowConfirmation: true,
    });
    assert.equal(result.operationId, null);
    assert.equal(result.state, "complete");
    assert.ok("referralApplicationId" in result);
    process.env.BILLING_REFERRALS_ENABLED = "false";
    assert.deepEqual(
      await collectStripeInvoice({
        userId: users[0],
        localSubscriptionId: scope.localSubscriptionId,
        invoiceId: scope.invoiceId,
        allowConfirmation: true,
      }),
      result,
    );
    const applied = await db.professional_referral_application.findUniqueOrThrow({
      where: { credit_id: credit.id },
    });
    assert.equal(applied.state, "applied");
    assert.equal(applied.charged_cents, 0);
    assert.equal(
      await db.billing_operation.count({
        where: { subscription_id: scope.localSubscriptionId, kind: "collection" },
      }),
      0,
    );
    const local = await db.professional_subscription.findUniqueOrThrow({
      where: { id: scope.localSubscriptionId },
    });
    assert.deepEqual(local.current_period_end, scope.periodEnd);
    const { readHistoryRecords } = await import(
      "../src/modules/api/admin/private/finance/history/repositories/AdminFinanceHistoryRepository"
    );
    const { projectAdminHistory } = await import(
      "../src/modules/api/admin/private/finance/history/use-cases/projection"
    );
    const context = {
      now: new Date(),
      fiscal: null,
      scopes: [
        { gateway: "stripe" as const, mode: "test" as const, accountId: identity.account_id },
      ],
    };
    const records = await db.$transaction((tx) =>
      readHistoryRecords(tx, { user_id: users[0] }, context),
    );
    const history = projectAdminHistory(records, {}, context);
    assert.equal(history.items.length, 1);
    assert.equal(history.items[0].financial_status, "referral_covered");
    assert.equal(history.items[0].amount_cents, 0);
    console.log(
      JSON.stringify({
        collectorCovered: true,
        cashOperationsCreated: 0,
        adminZeroHistory: true,
        replayWithFlagOff: true,
        creditSource: "temporary_fixture",
      }),
    );
    return applied.id;
  } finally {
    await db.notification_delivery.deleteMany({ where: { user_id: { in: users } } });
    await db.notification.deleteMany({ where: { user_id: { in: users } } });
    if (subscriptions.length)
      await db.billing_operation.deleteMany({ where: { subscription_id: { in: subscriptions } } });
    if (creditId)
      await db.professional_referral_application.deleteMany({ where: { credit_id: creditId } });
    if (creditId) await db.professional_referral_credit.delete({ where: { id: creditId } });
    if (registrationId)
      await db.professional_referral_registration.delete({ where: { id: registrationId } });
    if (receiptId) await db.billing_financial_receipt.delete({ where: { id: receiptId } });
    if (codeId) await db.professional_referral_code.delete({ where: { id: codeId } });
    if (subscriptions.length)
      await db.professional_subscription.deleteMany({ where: { id: { in: subscriptions } } });
    if (users.length) await db.billing_customer.deleteMany({ where: { user_id: { in: users } } });
    if (planId) await db.billing_price_version.deleteMany({ where: { plan_id: planId } });
    if (planId) await db.subscription_plan.delete({ where: { id: planId } });
    if (profiles.length)
      await db.psychologist_profile.deleteMany({ where: { id: { in: profiles } } });
    if (users.length) await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
}
