import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";

test("cancelled referral credits: consecutive, late, concurrent, scoped and no renewal", {
  skip: process.env.LECTUM_REFERRAL_DB_TESTS !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55439");
  assert.equal(url.pathname, "/lectum_referral_test");
  process.env.JWT_SECRET_KEY ??= randomUUID() + randomUUID();
  const { default: db } = await import("@/infra/database/prisma");
  const { applyCancelledReferralCredit } = await import("./cancelled-coverage");
  const { readReferralEntitlement } = await import("./entitlement");
  const { restoreFreePlanAfterProfessionalCancellation } = await import("../free-subscription");
  const { CurrentRepository } = await import(
    "@/modules/api/private/psychologist/billing/current/repositories/CurrentRepository"
  );
  const { ReferralConflictError } = await import("./repository");
  const run = randomUUID();
  const scope = { gateway: "stripe", mode: "test", account_id: `acct_${run}` };
  const users: string[] = [];
  const profiles: string[] = [];
  const contracts: string[] = [];
  const day = 86400000;
  const now = Date.now();
  const at = (days: number) => new Date(now + days * day);
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  let planId: string | undefined;
  let createdFreePlanId: string | undefined;
  const flag = process.env.BILLING_REFERRALS_ENABLED;
  try {
    process.env.BILLING_REFERRALS_ENABLED = "false";
    const plan = await db.subscription_plan.create({
      data: { slug: run, name: run, price_cents: 2990 },
    });
    planId = plan.id;
    const price = await db.billing_price_version.create({
      data: {
        ...scope,
        plan_id: plan.id,
        external_price_id: `price_${run}`,
        external_product_id: `prod_${run}`,
        amount_cents: 2990,
        currency: "BRL",
        interval: "month",
      },
    });
    for (let index = 0; index < 5; index++) {
      const user = await db.user.create({
        data: {
          name: "Referral QA",
          email: `${run}-${index}@example.invalid`,
          active: true,
          role: "psicologo",
        },
      });
      users.push(user.id);
      const profile = await db.psychologist_profile.create({ data: { user_id: user.id } });
      profiles.push(profile.id);
      const contract = await db.professional_subscription.create({
        data: {
          psychologist_id: profile.id,
          plan_id: plan.id,
          status: "cancelada",
          source: "stripe",
          gateway: "stripe",
          gateway_mode: scope.mode,
          gateway_account_id: scope.account_id,
          gateway_subscription_id: `sub_${profile.id}`,
          price_version_id: price.id,
          contracted_amount_cents: 2990,
          contracted_currency: "BRL",
          contracted_interval: "month",
          contracted_interval_count: 1,
          collection_policy: "manual_credit_cancel_requested_v1",
          current_period_end: at(-72),
        },
      });
      contracts.push(contract.id);
    }
    const code = await db.professional_referral_code.create({
      data: {
        owner_id: profiles[0],
        code: run.replaceAll("-", "").slice(0, 16).toUpperCase(),
      },
    });
    await db.billing_customer.create({
      data: { ...scope, user_id: users[0], external_customer_id: `cus_${run}`, state: "ready" },
    });
    for (let index = 1; index <= 4; index++) {
      const registration = await db.professional_referral_registration.create({
        data: {
          ...scope,
          code_id: code.id,
          referrer_id: profiles[0],
          recipient_id: profiles[index],
          subscription_id: contracts[index],
          recipient_cpf_hash: hash(`${run}-${index}-cpf`),
          recipient_crp_hash: hash(`${run}-${index}-crp`),
          terms_version: "test-v1",
          accepted_at: at(-100),
          state: "qualified",
        },
      });
      // Explicit granted-credit fixtures: qualification/payment tested separately in the Stripe smoke.
      await db.professional_referral_credit.create({
        data: {
          registration_id: registration.id,
          owner_id: profiles[0],
          receipt_id: `fixture_${run}_${index}`,
          granted_at: at([-62, -47, -1, 0][index - 1]),
        },
      });
    }
    const remote: StripeCanonicalSubscription = {
      mode: "test",
      accountId: scope.account_id,
      subscriptionId: `sub_${profiles[0]}`,
      customerId: `cus_${run}`,
      localSubscriptionId: contracts[0],
      attemptId: null,
      priceId: price.external_price_id,
      amountCents: 2990,
      currency: "BRL",
      interval: "month",
      status: "cancelada",
      gatewayStatus: "canceled",
      currentPeriodStart: at(-102),
      currentPeriodEnd: at(-72),
      cancelAtPeriodEnd: false,
      trialEnd: null,
      defaultPaymentMethodId: null,
      latestInvoiceId: null,
      latestInvoicePaid: false,
      latestInvoiceAmountPaid: 0,
      latestInvoicePaidAt: null,
      latestInvoicePeriodStart: null,
      latestInvoicePeriodEnd: null,
      latestInvoicePaymentVerified: false,
      latestInvoiceRefundedCents: 0,
      latestInvoiceDisputed: false,
    };
    const apply = (overrides: Partial<StripeCanonicalSubscription> = {}) =>
      applyCancelledReferralCredit({
        subscriptionId: contracts[0],
        remote: { ...remote, ...overrides },
        observedAt: new Date(),
      });
    await assert.rejects(
      apply({ gatewayStatus: "active", cancelAtPeriodEnd: true }),
      ReferralConflictError,
    );
    await assert.rejects(apply({ accountId: "acct_other" }), ReferralConflictError);
    await assert.rejects(apply({ mode: "live" }), ReferralConflictError);
    await assert.rejects(apply({ customerId: "cus_other" }), ReferralConflictError);
    await assert.rejects(apply({ priceId: "price_other" }), ReferralConflictError);
    await assert.rejects(
      applyCancelledReferralCredit({ subscriptionId: contracts[0], remote, observedAt: at(-1) }),
      ReferralConflictError,
    );
    await db.professional_subscription.update({
      where: { id: contracts[1] },
      data: {
        psychologist_id: profiles[0],
        status: "ativa",
      },
    });
    assert.equal(await apply(), null, "another active contract blocks allocation");
    await db.professional_subscription.update({
      where: { id: contracts[1] },
      data: {
        psychologist_id: profiles[1],
        status: "cancelada",
      },
    });
    const pending = await db.billing_operation.create({
      data: {
        ...scope,
        user_id: users[0],
        psychologist_id: profiles[0],
        subscription_id: contracts[0],
        kind: "collection",
        intent: "subscription",
        request_key: randomUUID(),
        state: "processing",
      },
    });
    assert.equal(await apply(), null, "unresolved payment blocks allocation");
    await db.billing_operation.delete({ where: { id: pending.id } });
    const first = await apply();
    assert.deepEqual(first?.period_start, at(-62));
    assert.deepEqual(first?.period_end, at(-32));
    // A subsequent sync may remove an expired entitlement; durable history still anchors the next cycle.
    await db.professional_subscription.update({
      where: { id: contracts[0] },
      data: { current_period_end: null },
    });
    const second = await apply();
    assert.deepEqual(second?.period_start, at(-32));
    assert.deepEqual(second?.period_end, at(-2));
    const freePlan = await db.subscription_plan.findFirst({
      where: { slug: "gratuito", active: true, deleted: false },
    });
    if (!freePlan) {
      const created = await db.subscription_plan.create({
        data: { slug: "gratuito", name: "Gratuito", price_cents: 0 },
      });
      createdFreePlanId = created.id;
    }
    const restoredFree = await restoreFreePlanAfterProfessionalCancellation({
      psychologistId: profiles[0],
      cancelledSubscriptionId: contracts[0],
      tx: db,
    });
    assert.ok(restoredFree?.id);
    contracts.push(restoredFree.id);
    assert.equal(restoredFree.plan?.slug, "gratuito");
    assert.equal(restoredFree.status, "ativa");
    const results = await Promise.all([apply(), apply(), apply()]);
    assert.equal(results.filter(Boolean).length, 1);
    const late = results.find(Boolean)!;
    assert.deepEqual(late.period_start, at(-1));
    assert.deepEqual(late.period_end, at(29));
    assert.equal(late.invoice_id, null);
    assert.equal(late.charged_cents, 0);
    assert.equal(await apply(), null, "fourth credit must wait for the current benefit to end");
    const local = await db.professional_subscription.findUniqueOrThrow({
      where: { id: contracts[0] },
    });
    assert.equal(local.status, "cancelada");
    assert.equal(local.collection_policy, "manual_credit_cancel_requested_v1");
    assert.deepEqual(local.current_period_end, at(29));
    const current = await new CurrentRepository().show(users[0]);
    assert.equal(current?.id, local.id, "late referral coverage takes precedence over free plan");
    const entitlement = await readReferralEntitlement(
      db,
      local,
      remote,
      { mode: "test", accountId: scope.account_id },
      new Date(),
    );
    assert.equal(entitlement?.status, "cancelada");
    assert.deepEqual(entitlement?.currentPeriodEnd, at(29));
    assert.equal(await db.billing_operation.count({ where: scope }), 0);
    assert.equal(await db.professional_referral_application.count({ where: scope }), 3);
    assert.equal(await db.notification_delivery.count({ where: { user_id: users[0] } }), 3);
  } finally {
    if (flag === undefined) delete process.env.BILLING_REFERRALS_ENABLED;
    else process.env.BILLING_REFERRALS_ENABLED = flag;
    await db.notification_delivery.deleteMany({ where: { user_id: { in: users } } });
    await db.notification.deleteMany({ where: { user_id: { in: users } } });
    await db.billing_operation.deleteMany({ where: scope });
    await db.professional_referral_application.deleteMany({ where: scope });
    await db.professional_referral_credit.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.professional_referral_registration.deleteMany({ where: scope });
    await db.professional_referral_code.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.professional_subscription.deleteMany({ where: { id: { in: contracts } } });
    await db.billing_customer.deleteMany({ where: scope });
    await db.billing_price_version.deleteMany({ where: scope });
    if (planId) await db.subscription_plan.delete({ where: { id: planId } });
    if (createdFreePlanId) await db.subscription_plan.delete({ where: { id: createdFreePlanId } });
    await db.psychologist_profile.deleteMany({ where: { id: { in: profiles } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
