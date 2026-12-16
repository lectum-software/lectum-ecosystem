import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mock } from "node:test";
import { parseEnv } from "node:util";
import Stripe from "stripe";

async function main() {
  assert.equal(process.env.LECTUM_REFERRAL_TRIAL_SMOKE, "1");
  const env = parseEnv(
    readFileSync(new URL("../../out/referral-sandbox/.env.local", import.meta.url), "utf8"),
  );
  assert.match(env.STRIPE_SECRET_KEY, /^(sk|rk)_test_/);
  assert.match(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, /^pk_test_/);
  Object.assign(process.env, {
    NODE_ENV: "test",
    BASE: "http://127.0.0.1:55440",
    DATABASE_URL: "postgresql://postgres@127.0.0.1:55439/lectum_referral_test",
    JWT_SECRET_KEY: randomUUID() + randomUUID(),
    STRIPE_ENV: "test",
    STRIPE_ACCOUNT_ID: "acct_1Uct1DGbqOEIkRNH",
    STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY,
    STRIPE_PUBLISHABLE_KEY: env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    BILLING_REFERRALS_ENABLED: "true",
    BILLING_REFERRAL_CHECKOUT_ENABLED: "true",
    BILLING_STRIPE_COLLECTION_ENABLED: "true",
    BILLING_REFERRAL_IDENTITY_KEY: randomBytes(32).toString("hex"),
    BILLING_REFERRAL_NOTICES_ENABLED: "false",
  });
  const client = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-10-28.endive",
    maxNetworkRetries: 0,
    timeout: 15000,
  });
  assert.equal((await client.accounts.retrieve()).id, process.env.STRIPE_ACCOUNT_ID);
  const { default: db } = await import("../src/infra/database/prisma");
  const { getStripeGateway } = await import("../src/modules/billing/payment-gateway");
  const { confirmStripeCheckout } = await import("../src/modules/billing/stripe/checkout-service");
  const { syncStripeSubscription } = await import("../src/modules/billing/stripe/sync");
  const { referralIdentityHashes } = await import("../src/modules/billing/referrals/identity");
  const { REFERRAL_TERMS_VERSION } = await import("../src/modules/billing/referrals/trial-policy");
  const gateway = getStripeGateway();
  const scope = { gateway: "stripe", mode: "test", account_id: process.env.STRIPE_ACCOUNT_ID! };
  const run = randomUUID();
  const paidTrial = process.env.LECTUM_REFERRAL_PAID_TRIAL_SMOKE === "1";
  const returnTrial = process.env.LECTUM_REFERRAL_RETURN_SMOKE === "1";
  assert.ok(!(paidTrial && returnTrial));
  const users: string[] = [];
  const profiles: string[] = [];
  let clockId: string | undefined;
  let createdPlan: string | undefined;
  let createdPrice: string | undefined;
  let stage = "prepare";
  try {
    // Isolated process clock only: start the trial in the past so the real collector
    // can validate its first invoice without accepting future financial evidence.
    if (paidTrial || returnTrial)
      mock.timers.enable({ apis: ["Date"], now: Date.now() - 31 * 86400000 });
    const prices = await client.prices.list({ active: true, type: "recurring", limit: 100 });
    const remotePrice = prices.data.find(
      (p) =>
        !p.livemode &&
        p.currency === "brl" &&
        p.recurring?.interval === "month" &&
        p.recurring.interval_count === 1 &&
        p.billing_scheme === "per_unit" &&
        (p.unit_amount ?? 0) > 0,
    );
    assert.ok(remotePrice?.unit_amount);
    let price = await db.billing_price_version.findFirst({
      where: { ...scope, external_price_id: remotePrice.id },
    });
    if (!price) {
      const plan = await db.subscription_plan.create({
        data: {
          slug: `trial-qa-${run}`,
          name: "Referral trial QA",
          price_cents: remotePrice.unit_amount,
        },
      });
      createdPlan = plan.id;
      price = await db.billing_price_version.create({
        data: {
          ...scope,
          plan_id: plan.id,
          external_price_id: remotePrice.id,
          external_product_id:
            typeof remotePrice.product === "string" ? remotePrice.product : remotePrice.product.id,
          amount_cents: remotePrice.unit_amount,
          currency: "BRL",
          interval: "month",
        },
      });
      createdPrice = price.id;
    }
    for (const role of ["owner", "recipient"]) {
      const user = await db.user.create({
        data: {
          name: "Referral trial QA",
          email: `${run}-${role}@example.invalid`,
          role: "psicologo",
          active: true,
          confirmed: true,
        },
      });
      users.push(user.id);
      const profile = await db.psychologist_profile.create({
        data: {
          user_id: user.id,
          ...(role === "recipient"
            ? { cpf: "11144477735", crp: "21/03324", whatsapp: "11999999999" }
            : {}),
        },
      });
      profiles.push(profile.id);
    }
    await db.billing_address.create({
      data: {
        user_id: users[1],
        zip: "01001000",
        street: "Sandbox",
        number: "1",
        district: "Teste",
        city: "Sao Paulo",
        state: "SP",
      },
    });
    const clock = await client.testHelpers.testClocks.create({
      frozen_time: Math.floor(Date.now() / 1000),
      name: `referral-trial-${run}`,
    });
    clockId = clock.id;
    const customer = await client.customers.create({
      test_clock: clock.id,
      email: `${run}-recipient@example.invalid`,
      metadata: { referral_smoke: run },
    });
    const localCustomer = await db.billing_customer.create({
      data: { ...scope, user_id: users[1], external_customer_id: customer.id, state: "ready" },
    });
    const local = await db.professional_subscription.create({
      data: {
        psychologist_id: profiles[1],
        plan_id: price.plan_id,
        source: "stripe",
        gateway: "stripe",
        gateway_mode: "test",
        gateway_account_id: scope.account_id,
        price_version_id: price.id,
        status: "inativa",
        collection_policy: "manual_credit_v1",
        contracted_amount_cents: price.amount_cents,
        contracted_currency: price.currency,
        contracted_interval: "month",
        contracted_interval_count: 1,
      },
    });
    const operation = await db.billing_operation.create({
      data: {
        ...scope,
        user_id: users[1],
        psychologist_id: profiles[1],
        subscription_id: local.id,
        customer_id: localCustomer.id,
        price_version_id: price.id,
        kind: "checkout",
        intent: "subscription",
        state: "requires_confirmation",
        request_key: randomUUID(),
      },
    });
    const setup = await gateway.createCheckoutSetup({
      attemptId: operation.id,
      localSubscriptionId: local.id,
      customerId: customer.id,
    });
    const confirmed = await client.setupIntents.confirm(setup.setupIntentId, {
      payment_method: "pm_card_visa",
    });
    assert.equal(confirmed.status, "succeeded");
    assert.equal(typeof confirmed.payment_method, "string");
    await db.billing_operation.update({
      where: { id: operation.id },
      data: {
        provider_setup_intent_id: setup.setupIntentId,
        provider_payment_method_id: confirmed.payment_method as string,
      },
    });
    const code = await db.professional_referral_code.create({
      data: { owner_id: profiles[0], code: run.replaceAll("-", "").slice(0, 16).toUpperCase() },
    });
    const acceptedAt = new Date();
    await db.professional_referral_checkout.create({
      data: {
        operation_id: operation.id,
        code: code.code,
        terms_version: REFERRAL_TERMS_VERSION,
        accepted_at: acceptedAt,
      },
    });
    const hashes = referralIdentityHashes({ cpf: "11144477735", crp: "21/03324" });
    // Admission is a fixture; card confirmation, trial activation, sync and provider reads are real.
    const registration = await db.professional_referral_registration.create({
      data: {
        ...scope,
        code_id: code.id,
        referrer_id: profiles[0],
        recipient_id: profiles[1],
        recipient_cpf_hash: hashes.cpfHash,
        recipient_crp_hash: hashes.crpHash,
        subscription_id: local.id,
        terms_version: REFERRAL_TERMS_VERSION,
        accepted_at: acceptedAt,
        state: "pending_validation",
      },
    });
    stage = "pending_validation";
    const pending = await confirmStripeCheckout(users[1], operation.id);
    assert.equal(pending.operation.state, "processing");
    const { billingAddressAccess } = await import("../src/modules/billing/invoices/address-access");
    assert.deepEqual(await billingAddressAccess(users[1]), {
      editable: true,
      maintenanceOnly: false,
      referralPending: true,
    });
    const { pendingReferralRegistration } = await import(
      "../src/modules/billing/referrals/pending-registration"
    );
    assert.equal(await pendingReferralRegistration(users[0], profiles[1]), false);
    const { AdminPsychologistRegistryVerificationRepository } = await import(
      "../src/modules/api/admin/private/psychologists/registry-verification/repositories/AdminPsychologistRegistryVerificationRepository"
    );
    const { buildResponse } = await import(
      "../src/modules/api/admin/private/psychologists/registry-verification/use-cases/services/registry-summary"
    );
    const reviewProfile =
      await new AdminPsychologistRegistryVerificationRepository().findPsychologist(profiles[1]);
    assert.ok(reviewProfile);
    assert.equal(reviewProfile.referral_registration_pending, true);
    assert.equal(buildResponse(reviewProfile).actions.can_approve_manually, true);
    assert.equal(
      (
        await db.professional_referral_registration.findUniqueOrThrow({
          where: { id: registration.id },
        })
      ).trial_started_at,
      null,
    );
    assert.equal(
      (await client.subscriptions.list({ customer: customer.id, status: "all" })).data.length,
      0,
    );
    stage = "manual_approval";
    await db.psychologist_profile.update({
      where: { id: profiles[1] },
      data: { crp_status: "aprovado" },
    });
    await db.professional_registry_check.create({
      data: {
        psychologist_id: profiles[1],
        provider: "manual_admin",
        cpf: "11144477735",
        registro: "03324",
        uf: "21",
        found: true,
      },
    });
    const completed = await confirmStripeCheckout(users[1], operation.id);
    assert.equal(completed.operation.state, "complete");
    const trial = await db.professional_referral_registration.findUniqueOrThrow({
      where: { id: registration.id },
    });
    assert.equal(trial.state, "trial");
    assert.equal(trial.trial_ends_at!.getTime() - trial.trial_started_at!.getTime(), 30 * 86400000);
    assert.equal(
      trial.qualification_ends_at!.getTime() - trial.trial_started_at!.getTime(),
      90 * 86400000,
    );
    const bound = await db.professional_subscription.findUniqueOrThrow({ where: { id: local.id } });
    assert.equal(bound.status, "ativa");
    assert.ok(bound.gateway_subscription_id);
    await syncStripeSubscription(bound.gateway_subscription_id, local.id);
    assert.equal(
      (await db.professional_subscription.findUniqueOrThrow({ where: { id: local.id } })).status,
      "ativa",
    );
    stage = "replay_and_cancel";
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED = "false";
    assert.equal((await confirmStripeCheckout(users[1], operation.id)).operation.state, "complete");
    assert.deepEqual(
      await db.professional_referral_registration.findUnique({ where: { id: registration.id } }),
      trial,
    );
    const subscriptions = await client.subscriptions.list({ customer: customer.id, status: "all" });
    assert.equal(subscriptions.data.length, 1);
    const remote = subscriptions.data[0];
    assert.equal(remote.pause_collection?.behavior, "keep_as_draft");
    assert.equal(remote.pause_collection?.resumes_at, null);
    assert.equal(remote.trial_end! * 1000, trial.trial_ends_at!.getTime());
    if (paidTrial) {
      stage = "first_cash_payment_and_reward";
      mock.timers.reset();
      const { exercisePaidReferralTrial } = await import("./referral-paid-trial-sandbox");
      await exercisePaidReferralTrial({
        client,
        clockId: clock.id,
        remoteId: remote.id,
        localId: local.id,
        registrationId: registration.id,
        trialEnd: remote.trial_end!,
        amountCents: price.amount_cents,
        ownerId: profiles[0],
      });
      return;
    }
    const { readReferralReminder } = await import(
      "../src/modules/billing/referrals/reminder-context"
    );
    const reminderTime = new Date(trial.trial_ends_at!.getTime() - 3 * 86400000);
    const reminder = await readReferralReminder(registration.id, reminderTime);
    assert.equal(reminder?.userId, users[1]);
    assert.equal(reminder?.event.amountCents, bound.contracted_amount_cents);
    assert.equal(await readReferralReminder(registration.id, trial.trial_started_at!), null);
    await client.subscriptions.cancel(remote.id, { invoice_now: false, prorate: false });
    assert.equal(await readReferralReminder(registration.id, reminderTime), null);
    await syncStripeSubscription(remote.id, local.id);
    const cancelled = await db.professional_subscription.findUniqueOrThrow({
      where: { id: local.id },
    });
    assert.equal(cancelled.status, "cancelada");
    assert.equal(cancelled.current_period_end?.getTime(), trial.trial_ends_at!.getTime());
    assert.equal(
      await db.billing_operation.count({
        where: { subscription_id: local.id, kind: "collection" },
      }),
      0,
    );
    const invoices = await client.invoices.list({ customer: customer.id, limit: 100 });
    assert.equal(invoices.has_more, false);
    assert.ok(invoices.data.every((invoice) => invoice.amount_paid === 0));
    if (returnTrial) {
      stage = "cancelled_trial_return";
      mock.timers.reset();
      const { exerciseReferralReturn } = await import("./referral-return-sandbox");
      await exerciseReferralReturn({
        client,
        clockId: clock.id,
        originalId: local.id,
        registrationId: registration.id,
        customerId: localCustomer.id,
        trialEnd: remote.trial_end!,
      });
    }
    console.log(
      JSON.stringify({
        sandbox: true,
        admissionSource: "fixture",
        pendingCreatesNoSubscription: true,
        manualApprovalStartsTrial: true,
        trialDays: 30,
        replayPreservesDates: true,
        cancellationPreservesAccess: true,
        reminderChecksCanonicalRenewal: true,
        measurementScope: "original_trial",
        cashOperations: 0,
        charged: 0,
      }),
    );
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? String(error.code) : "unknown";
    console.error(
      JSON.stringify({
        sandbox: true,
        stage,
        failed: true,
        code: /^[a-zA-Z_]{1,80}$/.test(code) ? code : "unknown",
      }),
    );
    process.exitCode = 1;
  } finally {
    mock.timers.reset();
    if (clockId) await client.testHelpers.testClocks.del(clockId);
    await db.notification_delivery.deleteMany({ where: { user_id: { in: users } } });
    await db.notification.deleteMany({ where: { user_id: { in: users } } });
    await db.professional_referral_application.deleteMany({
      where: { owner_id: { in: profiles } },
    });
    await db.professional_referral_credit.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.billing_financial_receipt.deleteMany({ where: { psychologist_id: { in: profiles } } });
    await db.billing_financial_reconciliation.deleteMany({
      where: { psychologist_id: { in: profiles } },
    });
    await db.professional_referral_registration.deleteMany({
      where: { recipient_id: { in: profiles } },
    });
    await db.professional_referral_code.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.professional_referral_checkout.deleteMany({
      where: { operation: { user_id: { in: users } } },
    });
    await db.billing_operation.deleteMany({ where: { user_id: { in: users } } });
    await db.payment_method.deleteMany({ where: { user_id: { in: users } } });
    await db.professional_subscription.deleteMany({ where: { psychologist_id: { in: profiles } } });
    await db.billing_customer.deleteMany({ where: { user_id: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    if (createdPrice) await db.billing_price_version.delete({ where: { id: createdPrice } });
    if (createdPlan) await db.subscription_plan.delete({ where: { id: createdPlan } });
    await db.$disconnect();
    console.log(JSON.stringify({ sandboxResourcesRemoved: true }));
  }
}

main().catch(() => {
  console.error("REFERRAL_TRIAL_SANDBOX_FAILED");
  process.exitCode = 1;
});
