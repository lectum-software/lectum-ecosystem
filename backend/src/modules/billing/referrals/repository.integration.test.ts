import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";

test("referral credits are idempotent and concurrent coverage consumes once in isolated PostgreSQL", {
  skip: process.env.LECTUM_REFERRAL_DB_TESTS !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55439");
  assert.equal(url.pathname, "/lectum_referral_test");
  process.env.JWT_SECRET_KEY ??= randomUUID() + randomUUID();
  const { default: collectionDb } = await import("@/infra/database/prisma");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@/external/generated/prisma/client");
  const { ReferralRepository, ReferralConflictError } = await import("./repository");
  const { hasReferralCollectionHold } = await import("./collection-guard");
  const { storedFinancialReceiptHash } = await import("../stripe/financial-ledger/policy");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
  const repo = new ReferralRepository(db);
  const { ReferralCodeRepository } = await import("./code-repository");
  const { generateReferralCode } = await import("./code-format");
  let collisionAttempts = 0;
  const codeRepository = new ReferralCodeRepository(db, (name) =>
    collisionAttempts++ === 0 ? "ANA2222" : generateReferralCode(name),
  );
  const prefix = `referral-qa-${randomUUID()}`;
  const scope = { gateway: "stripe", mode: "test", account_id: `acct_${prefix}` };
  const day = 86_400_000;
  const start = new Date("2026-01-01T00:00:00Z");
  const at = (days: number) => new Date(start.getTime() + days * day);
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  const users: string[] = [];
  const profiles: string[] = [];
  let planId: string | undefined;
  let codeId: string | undefined;
  try {
    for (const suffix of ["owner", "recipient"]) {
      const user = await db.user.create({
        data: {
          name: prefix,
          email: `${prefix}-${suffix}@example.invalid`,
          role: "psicologo",
          active: true,
        },
      });
      users.push(user.id);
      const profile = await db.psychologist_profile.create({
        data: { user_id: user.id, professional_first_name: "Ana" },
      });
      profiles.push(profile.id);
    }
    const plan = await db.subscription_plan.create({
      data: { slug: prefix, name: prefix, price_cents: 2990 },
    });
    planId = plan.id;
    const price = await db.billing_price_version.create({
      data: {
        ...scope,
        plan_id: plan.id,
        external_price_id: `price_${prefix}`,
        external_product_id: `prod_${prefix}`,
        amount_cents: 2990,
        currency: "BRL",
        interval: "month",
      },
    });
    await db.billing_customer.create({
      data: {
        ...scope,
        user_id: users[0],
        external_customer_id: `cus_${prefix}`,
        state: "ready",
      },
    });
    const subscriptions = [];
    for (const profileId of profiles) {
      subscriptions.push(
        await db.professional_subscription.create({
          data: {
            psychologist_id: profileId,
            plan_id: plan.id,
            status: "ativa",
            source: "stripe",
            gateway: scope.gateway,
            gateway_mode: scope.mode,
            gateway_account_id: scope.account_id,
            gateway_subscription_id: `sub_${profileId}`,
            contracted_currency: "BRL",
            contracted_amount_cents: 2990,
            contracted_interval: "month",
            contracted_interval_count: 1,
            collection_policy: "manual_credit_v1",
            price_version_id: price.id,
          },
        }),
      );
    }
    const [owner, recipient] = subscriptions;
    const currentStart = new Date(Date.now() - day);
    const currentEnd = new Date(Date.now() + 29 * day);
    const existingOwner = await db.professional_subscription.update({
      where: { id: owner.id },
      data: { createdAt: new Date("2020-01-01T00:00:00Z"), current_period_end: currentEnd },
    });
    const codeInput = {
      userId: users[0],
      subscriptionId: owner.id,
      expectedRevision: existingOwner.updatedAt,
      evidence: {
        identity: { accountId: scope.account_id, mode: "test" as const },
        customerId: `cus_${prefix}`,
        priceId: price.external_price_id,
        observedAt: new Date(),
        receipt: null,
        remote: {
          accountId: scope.account_id,
          mode: "test" as const,
          subscriptionId: owner.gateway_subscription_id!,
          customerId: `cus_${prefix}`,
          localSubscriptionId: owner.id,
          attemptId: null,
          priceId: price.external_price_id,
          amountCents: 2990,
          currency: "BRL" as const,
          interval: "month" as const,
          status: "ativa" as const,
          gatewayStatus: "active",
          currentPeriodStart: currentStart,
          currentPeriodEnd: currentEnd,
          cancelAtPeriodEnd: false,
          trialEnd: null,
          defaultPaymentMethodId: `pm_${prefix}`,
          latestInvoiceId: `in_existing_${prefix}`,
          latestInvoicePaid: true,
          latestInvoiceAmountPaid: 2990,
          latestInvoicePaidAt: currentStart,
          latestInvoicePaymentPaidAt: currentStart,
          latestInvoicePeriodStart: currentStart,
          latestInvoicePeriodEnd: currentEnd,
          latestInvoicePaymentVerified: true,
          latestInvoiceRefundedCents: 0,
          latestInvoiceDisputed: false,
        },
      },
    };
    await db.professional_referral_code.create({
      data: { owner_id: profiles[1], code: "ANA2222" },
    });
    const issued = await Promise.all(
      Array.from({ length: 4 }, () => codeRepository.issue(codeInput)),
    );
    assert.equal(new Set(issued.map((row) => row.id)).size, 1);
    const code = issued[0];
    codeId = code.id;
    assert.match(code.code, /^ANA[A-HJ-NP-Z2-9]{4}$/);
    assert.notEqual(code.code, "ANA2222");
    assert.ok(collisionAttempts >= 2);
    assert.equal((await codeRepository.issue(codeInput)).code, code.code);
    const legacyCode = "ABCDEF0123456789";
    await db.professional_referral_code.update({
      where: { id: code.id },
      data: { code: legacyCode },
    });
    assert.equal((await codeRepository.issue(codeInput)).code, legacyCode);
    await db.professional_referral_code.update({
      where: { id: code.id },
      data: { code: code.code },
    });
    assert.equal(
      await db.professional_subscription.count({ where: { psychologist_id: profiles[0] } }),
      1,
    );
    assert.deepEqual(
      await db.professional_subscription.findUnique({ where: { id: owner.id } }),
      existingOwner,
    );
    await assert.rejects(
      codeRepository.issue({ ...codeInput, userId: users[1] }),
      ReferralConflictError,
    );
    const { verifyRegistrationCases } = await import("./registration.integration-cases");
    await verifyRegistrationCases({
      db,
      users,
      profiles,
      prefix,
      scope,
      day,
      plan,
      price,
      owner,
      existingOwner,
      code,
      codeInput,
    });
    await assert.rejects(
      codeRepository.issue({
        ...codeInput,
        evidence: {
          ...codeInput.evidence,
          remote: { ...codeInput.evidence.remote, cancelAtPeriodEnd: true },
        },
      }),
      ReferralConflictError,
    );
    await db.professional_subscription.update({
      where: { id: owner.id },
      data: { status: "cancelada" },
    });
    await assert.rejects(codeRepository.issue(codeInput), ReferralConflictError);
    assert.equal(
      await db.professional_referral_code.count({ where: { owner_id: profiles[0] } }),
      1,
    );
    await db.professional_subscription.update({
      where: { id: owner.id },
      data: { status: "ativa" },
    });
    await assert.rejects(codeRepository.issue(codeInput), ReferralConflictError);
    const registration = await db.professional_referral_registration.create({
      data: {
        code_id: code.id,
        referrer_id: profiles[0],
        recipient_id: profiles[1],
        recipient_cpf_hash: hash(`${prefix}:cpf`),
        recipient_crp_hash: hash(`${prefix}:crp`),
        subscription_id: recipient.id,
        ...scope,
        terms_version: "test-v1",
        accepted_at: start,
        state: "trial",
        trial_started_at: start,
        trial_ends_at: at(30),
        qualification_ends_at: at(90),
        validation_source: "admin_approved",
        validation_reference: prefix,
      },
    });
    const { ReferralDashboardRepository } = await import(
      "@/modules/api/private/psychologist/billing/referrals/repositories/ReferralDashboardRepository"
    );
    const dashboard = new ReferralDashboardRepository();
    const referralHistory = await dashboard.history(profiles[0], 1, scope.mode, scope.account_id);
    assert.equal(referralHistory.items.length, 1);
    assert.deepEqual(Object.keys(referralHistory.items[0]).sort(), [
      "benefit",
      "earned_at",
      "id",
      "name",
      "period_end",
      "period_start",
      "registered_at",
      "status",
    ]);
    assert.equal(referralHistory.items[0].name, prefix);
    assert.deepEqual(await dashboard.summary(profiles[0], scope.mode, scope.account_id, at(20)), {
      pending: 1,
      available: 0,
      used: 0,
    });
    assert.deepEqual(await dashboard.summary(profiles[0], "live", scope.account_id, at(20)), {
      pending: 0,
      available: 0,
      used: 0,
    });
    assert.equal(
      (await dashboard.history(profiles[0], 1, scope.mode, scope.account_id, "pending", at(20)))
        .items.length,
      1,
    );
    assert.equal(
      (await dashboard.history(profiles[0], 1, scope.mode, scope.account_id, "pending", at(90)))
        .items.length,
      1,
    );
    assert.equal(
      (
        await dashboard.history(
          profiles[0],
          1,
          scope.mode,
          scope.account_id,
          "closed",
          new Date(at(90).getTime() + 1),
        )
      ).items.length,
      1,
    );
    assert.equal(
      (await dashboard.history(profiles[0], 1, scope.mode, scope.account_id, "earned", at(20)))
        .items.length,
      0,
    );
    assert.equal(
      (await dashboard.history(profiles[1], 1, scope.mode, scope.account_id)).items.length,
      0,
    );
    assert.equal(
      (await dashboard.history(profiles[0], 1, "live", scope.account_id)).items.length,
      0,
    );
    assert.equal(
      (await dashboard.history(profiles[0], 1, scope.mode, "other-account")).items.length,
      0,
    );
    assert.equal(
      (await dashboard.history(profiles[0], 2, scope.mode, scope.account_id)).items.length,
      0,
    );
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM professional_subscriptions WHERE id = ${recipient.id} FOR UPDATE`;
      const holdScope = { ...scope, invoice_id: "uncovered", subscription_id: recipient.id };
      assert.equal(await hasReferralCollectionHold(tx, holdScope), false);
      assert.equal(
        await hasReferralCollectionHold(tx, { ...holdScope, account_id: "wrong-account" }),
        true,
      );
      await tx.professional_referral_registration.update({
        where: { id: registration.id },
        data: { state: "pending_validation" },
      });
      assert.equal(await hasReferralCollectionHold(tx, holdScope), true);
      await tx.professional_referral_registration.update({
        where: { id: registration.id },
        data: { state: "trial" },
      });
    });
    const receipt = await db.billing_financial_receipt.create({
      data: {
        ...scope,
        subscription_id: recipient.id,
        psychologist_id: profiles[1],
        provider_subscription_id: recipient.gateway_subscription_id!,
        invoice_id: `in_${prefix}`,
        invoice_payment_id: `inpay_${prefix}`,
        payment_intent_id: `pi_${prefix}`,
        charge_id: `ch_${prefix}`,
        price_id: `price_${prefix}`,
        price_version_id: price.id,
        currency: "BRL",
        amount_paid_cents: 2990,
        paid_at: at(31),
        invoice_paid_at: at(31),
        period_start: at(30),
        period_end: at(60),
        immutable_hash: hash(prefix),
        current_state: "paid",
        observed_at: at(31),
      },
    });
    await assert.rejects(repo.grantFromReceipt(registration.id, receipt.id), ReferralConflictError);
    await db.billing_financial_receipt.update({
      where: { id: receipt.id },
      data: { immutable_hash: storedFinancialReceiptHash(receipt) },
    });
    await assert.rejects(
      db.billing_financial_receipt.update({
        where: { id: receipt.id },
        data: { amount_paid_cents: 0 },
      }),
    );
    await db.billing_financial_receipt.update({
      where: { id: receipt.id },
      data: { current_state: "refunded" },
    });
    await assert.rejects(repo.grantFromReceipt(registration.id, receipt.id), ReferralConflictError);
    await db.billing_financial_receipt.update({
      where: { id: receipt.id },
      data: { current_state: "paid" },
    });
    const scan = await db.billing_financial_reconciliation.create({
      data: {
        ...scope,
        subscription_id: recipient.id,
        psychologist_id: profiles[1],
        provider_subscription_id: recipient.gateway_subscription_id!,
        state: "complete",
        requested_revision: 1,
        processed_revision: 1,
        scan_started_at: at(31),
        covered_from: start,
        covered_through: at(32),
        receipts_complete: true,
        periods_complete: true,
      },
    });
    const originalFlag = process.env.BILLING_REFERRALS_ENABLED;
    try {
      process.env.BILLING_REFERRALS_ENABLED = "false";
      assert.equal(await db.$transaction((tx) => repo.grantAfterCompletedScan(tx, scan)), null);
      process.env.BILLING_REFERRALS_ENABLED = "true";
      for (const incomplete of [
        { ...scan, state: "pending" },
        { ...scan, receipts_complete: false },
        { ...scan, requested_revision: 2 },
        { ...scan, covered_from: at(1) },
        { ...scan, scan_started_at: at(32) },
        { ...scan, account_id: "other-account" },
      ])
        assert.equal(
          await db.$transaction((tx) => repo.grantAfterCompletedScan(tx, incomplete)),
          null,
        );
      await assert.rejects(
        db.$transaction(async (tx) => {
          assert.ok(await repo.grantAfterCompletedScan(tx, scan));
          throw new Error("rollback-grant-fixture");
        }),
        /rollback-grant-fixture/,
      );
      assert.equal(
        await db.professional_referral_credit.count({
          where: { registration_id: registration.id },
        }),
        0,
      );
      assert.equal(
        (
          await db.professional_referral_registration.findUniqueOrThrow({
            where: { id: registration.id },
          })
        ).state,
        "trial",
      );
    } finally {
      if (originalFlag === undefined) delete process.env.BILLING_REFERRALS_ENABLED;
      else process.env.BILLING_REFERRALS_ENABLED = originalFlag;
    }
    assert.equal(
      await db.notification_delivery.count({
        where: { user_id: users[0], trigger_key: "professional_referral" },
      }),
      0,
      "rolling back the benefit also rolls back its queued email",
    );
    const grants = await Promise.all(
      Array.from({ length: 4 }, () => repo.grantFromReceipt(registration.id, receipt.id)),
    );
    assert.equal(new Set(grants.map((credit) => credit.id)).size, 1);
    assert.deepEqual(await dashboard.summary(profiles[0], scope.mode, scope.account_id, at(31)), {
      pending: 0,
      available: 1,
      used: 0,
    });
    assert.equal(
      (await dashboard.history(profiles[0], 1, scope.mode, scope.account_id, "earned", at(100)))
        .items.length,
      1,
    );
    assert.equal(
      (await dashboard.history(profiles[0], 1, scope.mode, scope.account_id, "closed", at(100)))
        .items.length,
      0,
    );
    assert.equal(
      await db.notification_delivery.count({
        where: { user_id: users[0], trigger_key: "professional_referral" },
      }),
      1,
    );
    assert.equal(
      await db.notification.count({
        where: { user_id: users[0], message_key: "professional_referral" },
      }),
      1,
    );
    await db.billing_financial_receipt.update({
      where: { id: receipt.id },
      data: { current_state: "refunded", refunded_cents: 2990 },
    });
    assert.equal((await repo.grantFromReceipt(registration.id, receipt.id)).id, grants[0].id);
    const { verifyCoverageCases } = await import("./coverage.integration-cases");
    await verifyCoverageCases({
      db,
      repo,
      dashboard,
      users,
      profiles,
      prefix,
      scope,
      day,
      at,
      owner,
      currentStart,
      currentEnd,
    });
  } finally {
    await db.notification_delivery.deleteMany({ where: { user_id: { in: users } } });
    await db.notification.deleteMany({ where: { user_id: { in: users } } });
    await db.billing_financial_reconciliation.deleteMany({ where: scope });
    await db.professional_referral_checkout.deleteMany({ where: { operation: scope } });
    await db.billing_operation.deleteMany({ where: scope });
    await db.professional_referral_application.deleteMany({ where: scope });
    await db.professional_referral_credit.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.professional_referral_registration.deleteMany({ where: scope });
    if (codeId) await db.professional_referral_code.delete({ where: { id: codeId } });
    await db.professional_referral_code.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.billing_financial_receipt.deleteMany({ where: scope });
    await db.professional_subscription.deleteMany({ where: { psychologist_id: { in: profiles } } });
    await db.billing_customer.deleteMany({ where: scope });
    await db.billing_price_version.deleteMany({ where: scope });
    if (planId) await db.subscription_plan.delete({ where: { id: planId } });
    await db.psychologist_profile.deleteMany({ where: { id: { in: profiles } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
    await collectionDb.$disconnect();
  }
});
