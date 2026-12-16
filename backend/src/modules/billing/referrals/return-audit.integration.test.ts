import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";

test("return keeps original referral dates and grants once only after complete contract audits", {
  skip: process.env.LECTUM_REFERRAL_DB_TESTS !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55439");
  assert.equal(url.pathname, "/lectum_referral_test");
  process.env.JWT_SECRET_KEY ??= randomUUID() + randomUUID();
  const { default: db } = await import("@/infra/database/prisma");
  const { ReferralRepository } = await import("./repository");
  const { storedFinancialReceiptHash } = await import("../stripe/financial-ledger/policy");
  const { selectCheckoutReferral } = await import("./checkout-selection");
  const { REFERRAL_TERMS_VERSION } = await import("./trial-policy");
  const repo = new ReferralRepository(db);
  const run = randomUUID();
  const scope = { gateway: "stripe", mode: "test", account_id: `acct_${run}` };
  const day = 86_400_000;
  const start = new Date(Date.now() - 60 * day);
  const at = (days: number) => new Date(start.getTime() + days * day);
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  const users: string[] = [];
  const profiles: string[] = [];
  let planId: string | undefined;
  const flag = process.env.BILLING_REFERRALS_ENABLED;
  process.env.BILLING_REFERRALS_ENABLED = "true";
  try {
    for (const name of ["owner", "recipient"]) {
      const user = await db.user.create({
        data: {
          email: `${run}-${name}@example.invalid`,
          name,
          role: "psicologo",
          active: true,
        },
      });
      users.push(user.id);
      const profile = await db.psychologist_profile.create({ data: { user_id: user.id } });
      profiles.push(profile.id);
    }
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
    const contracts = [];
    for (const [index, status] of ["cancelada", "ativa"].entries()) {
      contracts.push(
        await db.professional_subscription.create({
          data: {
            psychologist_id: profiles[1],
            plan_id: plan.id,
            source: "stripe",
            gateway: "stripe",
            gateway_mode: scope.mode,
            gateway_account_id: scope.account_id,
            gateway_subscription_id: `sub_${run}_${index}`,
            status,
            price_version_id: price.id,
            contracted_currency: "BRL",
            contracted_amount_cents: 2990,
            contracted_interval: "month",
            contracted_interval_count: 1,
            collection_policy: "manual_credit_v1",
            createdAt: at(index === 0 ? -1 : 40),
          },
        }),
      );
    }
    const [original, returning] = contracts;
    const code = await db.professional_referral_code.create({
      data: {
        owner_id: profiles[0],
        code: hash(run).slice(0, 16).toUpperCase(),
      },
    });
    const registration = await db.professional_referral_registration.create({
      data: {
        ...scope,
        code_id: code.id,
        referrer_id: profiles[0],
        recipient_id: profiles[1],
        recipient_cpf_hash: hash(`${run}:cpf`),
        recipient_crp_hash: hash(`${run}:crp`),
        subscription_id: original.id,
        terms_version: REFERRAL_TERMS_VERSION,
        accepted_at: at(-1),
        trial_started_at: start,
        trial_ends_at: at(30),
        qualification_ends_at: at(90),
        state: "cancelled",
        validation_source: "admin_approved",
        validation_reference: run,
      },
    });
    const operation = await db.billing_operation.create({
      data: {
        ...scope,
        user_id: users[1],
        psychologist_id: profiles[1],
        subscription_id: returning.id,
        kind: "checkout",
        intent: "subscription",
        request_key: run,
      },
    });
    await db.$transaction((tx) => selectCheckoutReferral(tx, operation, undefined));
    await assert.rejects(
      db.$transaction((tx) =>
        selectCheckoutReferral(tx, operation, {
          code: code.code,
          terms_version: REFERRAL_TERMS_VERSION,
          accepted: true,
        }),
      ),
    );
    assert.equal(
      await db.professional_referral_checkout.count({ where: { operation_id: operation.id } }),
      0,
    );
    const receipt = await db.billing_financial_receipt.create({
      data: {
        ...scope,
        subscription_id: returning.id,
        psychologist_id: profiles[1],
        provider_subscription_id: returning.gateway_subscription_id!,
        invoice_id: `in_${run}`,
        invoice_payment_id: `inpay_${run}`,
        payment_intent_id: `pi_${run}`,
        charge_id: `ch_${run}`,
        price_id: price.external_price_id,
        price_version_id: price.id,
        currency: "BRL",
        amount_paid_cents: 2990,
        paid_at: at(41),
        invoice_paid_at: at(41),
        period_start: at(40),
        period_end: at(70),
        immutable_hash: hash(run),
        current_state: "paid",
        observed_at: at(45),
      },
    });
    await db.billing_financial_receipt.update({
      where: { id: receipt.id },
      data: {
        immutable_hash: storedFinancialReceiptHash(receipt),
      },
    });
    const scan = await db.billing_financial_reconciliation.create({
      data: {
        ...scope,
        subscription_id: returning.id,
        psychologist_id: profiles[1],
        provider_subscription_id: returning.gateway_subscription_id!,
        state: "complete",
        requested_revision: 1,
        processed_revision: 1,
        scan_started_at: at(44),
        covered_from: at(40),
        covered_through: at(44),
        receipts_complete: true,
        periods_complete: true,
      },
    });
    const attempt = () => db.$transaction((tx) => repo.grantAfterCompletedScan(tx, scan));
    assert.equal(await attempt(), null, "missing original audit must be queued, not rewarded");
    const oldScan = await db.billing_financial_reconciliation.findFirstOrThrow({
      where: {
        ...scope,
        subscription_id: original.id,
      },
    });
    assert.equal(oldScan.state, "pending");
    await assert.rejects(repo.grantFromReceipt(registration.id, receipt.id));
    await db.billing_financial_reconciliation.update({
      where: { id: oldScan.id },
      data: {
        state: "complete",
        processed_revision: 1,
        scan_started_at: at(10),
        covered_from: at(-1),
        covered_through: at(10),
        receipts_complete: true,
        periods_complete: true,
      },
    });
    assert.equal(await attempt(), null, "pre-return scan must be refreshed through the payment");
    const refreshed = await db.billing_financial_reconciliation.findUniqueOrThrow({
      where: { id: oldScan.id },
    });
    assert.equal(refreshed.state, "pending");
    assert.equal(refreshed.requested_revision, 2);
    await attempt();
    assert.equal(
      (await db.billing_financial_reconciliation.findUniqueOrThrow({ where: { id: oldScan.id } }))
        .requested_revision,
      2,
    );
    await db.billing_financial_reconciliation.update({
      where: { id: oldScan.id },
      data: {
        state: "complete",
        processed_revision: 2,
        scan_started_at: at(45),
        covered_from: at(-1),
        covered_through: at(45),
        receipts_complete: true,
        periods_complete: true,
      },
    });
    await db.professional_subscription.update({
      where: { id: original.id },
      data: { status: "ativa" },
    });
    assert.equal(await attempt(), null);
    await db.professional_subscription.update({
      where: { id: original.id },
      data: { status: "cancelada" },
    });
    for (const change of [
      { provider_subscription_id: "sub_other" },
      { periods_complete: false },
      { state: "review_required" },
    ]) {
      await db.billing_financial_reconciliation.update({ where: { id: oldScan.id }, data: change });
      assert.equal(await attempt(), null);
      await db.billing_financial_reconciliation.update({
        where: { id: oldScan.id },
        data: {
          provider_subscription_id: original.gateway_subscription_id!,
          periods_complete: true,
          state: "complete",
          processed_revision: 2,
          requested_revision: 2,
          scan_started_at: at(45),
          covered_from: at(-1),
          covered_through: at(45),
          receipts_complete: true,
        },
      });
    }
    await db.billing_financial_receipt.update({
      where: { id: receipt.id },
      data: { current_state: "refunded" },
    });
    assert.equal(await attempt(), null);
    await db.billing_financial_receipt.update({
      where: { id: receipt.id },
      data: { current_state: "paid" },
    });
    await db.professional_referral_registration.update({
      where: { id: registration.id },
      data: {
        trial_started_at: at(-100),
        trial_ends_at: at(-70),
        qualification_ends_at: at(-10),
      },
    });
    assert.equal(await attempt(), null, "return cannot restart the ninety-day window");
    await db.professional_referral_registration.update({
      where: { id: registration.id },
      data: {
        trial_started_at: start,
        trial_ends_at: at(30),
        qualification_ends_at: at(90),
      },
    });
    const finalScan = await db.billing_financial_reconciliation.findUniqueOrThrow({
      where: { id: oldScan.id },
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        db.$transaction((tx) => repo.grantAfterCompletedScan(tx, finalScan)),
      ),
    );
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(
      await db.professional_referral_credit.count({ where: { registration_id: registration.id } }),
      1,
    );
    const saved = await db.professional_referral_registration.findUniqueOrThrow({
      where: { id: registration.id },
    });
    assert.equal(saved.subscription_id, original.id);
    assert.equal(saved.code_id, registration.code_id);
    assert.deepEqual(saved.trial_started_at, registration.trial_started_at);
    assert.deepEqual(saved.trial_ends_at, registration.trial_ends_at);
    assert.deepEqual(saved.qualification_ends_at, registration.qualification_ends_at);
    assert.equal(saved.state, "qualified");
    assert.equal((await repo.grantFromReceipt(registration.id, receipt.id)).receipt_id, receipt.id);
    assert.equal(await db.notification_delivery.count({ where: { user_id: users[0] } }), 1);
  } finally {
    await db.notification_delivery.deleteMany({ where: { user_id: { in: users } } });
    await db.notification.deleteMany({ where: { user_id: { in: users } } });
    await db.professional_referral_credit.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.professional_referral_registration.deleteMany({ where: scope });
    await db.professional_referral_code.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.billing_financial_reconciliation.deleteMany({
      where: { psychologist_id: { in: profiles } },
    });
    await db.billing_financial_receipt.deleteMany({ where: scope });
    await db.billing_operation.deleteMany({ where: scope });
    await db.professional_subscription.deleteMany({ where: { psychologist_id: { in: profiles } } });
    await db.billing_price_version.deleteMany({ where: scope });
    if (planId) await db.subscription_plan.delete({ where: { id: planId } });
    await db.psychologist_profile.deleteMany({ where: { id: { in: profiles } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
    if (flag === undefined) delete process.env.BILLING_REFERRALS_ENABLED;
    else process.env.BILLING_REFERRALS_ENABLED = flag;
  }
});
