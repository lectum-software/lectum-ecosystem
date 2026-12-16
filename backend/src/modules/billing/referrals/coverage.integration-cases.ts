import assert from "node:assert/strict";
import type { PrismaClient, professional_subscription } from "@/external/generated/prisma/client";
import type { ReferralDashboardRepository } from "@/modules/api/private/psychologist/billing/referrals/repositories/ReferralDashboardRepository";
import { StripeCollectionRepository } from "../stripe/collection-repository";
import { hasReferralCoverage } from "./collection-guard";
import { ReferralConflictError, type ReferralRepository } from "./repository";
export async function verifyCoverageCases(context: {
  db: PrismaClient;
  repo: ReferralRepository;
  dashboard: ReferralDashboardRepository;
  users: string[];
  profiles: string[];
  prefix: string;
  scope: { gateway: string; mode: string; account_id: string };
  day: number;
  at: (days: number) => Date;
  owner: professional_subscription;
  currentStart: Date;
  currentEnd: Date;
}) {
  const {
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
  } = context;
  const input = {
    ownerId: profiles[0],
    subscriptionId: owner.id,
    invoiceId: `in_owner_${prefix}`,
    periodStart: at(31),
    periodEnd: at(61),
    gateway: scope.gateway,
    mode: scope.mode,
    accountId: scope.account_id,
  };
  await db.billing_operation.create({
    data: {
      ...scope,
      user_id: users[0],
      psychologist_id: profiles[0],
      subscription_id: owner.id,
      provider_subscription_id: owner.gateway_subscription_id,
      kind: "checkout",
      intent: "subscription",
      state: "complete",
      request_key: prefix,
    },
  });
  const collector = new StripeCollectionRepository();
  const identity = { mode: "test" as const, accountId: scope.account_id };
  const target = await collector.target(owner.id, identity, users[0]);
  const collectionInput = {
    target,
    identity,
    invoiceId: input.invoiceId,
    paymentMethodId: `pm_${prefix}`,
    initialInvoice: false,
  };
  const collection = await collector.reserve(collectionInput);
  await assert.rejects(repo.reserveCoverage(input), ReferralConflictError);
  await db.billing_operation.update({ where: { id: collection.id }, data: { state: "failed" } });
  await assert.rejects(repo.reserveCoverage(input), ReferralConflictError);
  assert.equal(await db.professional_referral_application.count({ where: scope }), 0);
  // Only delete this test fixture; production failures require reconciliation.
  await db.billing_operation.delete({ where: { id: collection.id } });
  const referralFlag = process.env.BILLING_REFERRALS_ENABLED;
  process.env.BILLING_REFERRALS_ENABLED = "true";
  try {
    await assert.rejects(collector.reserve(collectionInput), {
      code: "billing_collection_unavailable",
    });
    assert.equal(
      await db.billing_operation.count({ where: { ...scope, kind: "collection" } }),
      0,
      "an available credit prevents reserving a new cash collection",
    );
  } finally {
    if (referralFlag === undefined) delete process.env.BILLING_REFERRALS_ENABLED;
    else process.env.BILLING_REFERRALS_ENABLED = referralFlag;
  }
  const applications = await Promise.all(
    Array.from({ length: 4 }, () => repo.reserveCoverage(input)),
  );
  assert.equal(new Set(applications.map((application) => application?.id)).size, 1);
  assert.ok(applications[0]);
  assert.equal(applications[0].charged_cents, 0);
  assert.equal(applications[0].state, "reserved");
  await assert.rejects(collector.reserve(collectionInput), {
    code: "billing_collection_unavailable",
  });
  // Simulate a legacy inconsistent row: even recovery must not charge covered invoices.
  await db.billing_operation.create({
    data: { ...collection, lease_token: "qa-lease", lease_until: new Date(Date.now() + 60_000) },
  });
  assert.equal(await collector.renew(collection, "qa-lease"), false);
  const uncoveredLease = await db.billing_operation.update({
    where: { id: collection.id },
    data: { lease_token: null, lease_until: null },
  });
  assert.equal(await collector.claim(uncoveredLease), null);
  await db.billing_operation.delete({ where: { id: collection.id } });
  await assert.rejects(
    repo.reserveCoverage({ ...input, accountId: "another-account" }),
    ReferralConflictError,
  );
  await assert.rejects(
    repo.reserveCoverage({ ...input, invoiceId: "another-invoice" }),
    ReferralConflictError,
  );
  await assert.rejects(
    repo.reserveCoverage({ ...input, periodStart: at(32) }),
    ReferralConflictError,
  );
  assert.equal(
    await repo.reserveCoverage({
      ...input,
      invoiceId: "next-invoice",
      periodStart: at(61),
      periodEnd: at(91),
    }),
    null,
  );
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM professional_subscriptions WHERE id = ${owner.id} FOR UPDATE`;
    assert.equal(await hasReferralCoverage(tx, { ...scope, invoice_id: input.invoiceId }), true);
    assert.equal(await hasReferralCoverage(tx, { ...scope, invoice_id: "uncovered" }), false);
  });
  await assert.rejects(
    db.professional_referral_application.update({
      where: { id: applications[0].id },
      data: { charged_cents: 2990 },
    }),
  );
  assert.equal(
    await db.professional_referral_credit.count({ where: { owner_id: profiles[0] } }),
    1,
  );
  assert.equal(await db.billing_operation.count({ where: { ...scope, kind: "collection" } }), 0);
  const { readHistoryRecords } = await import(
    "@/modules/api/admin/private/finance/history/repositories/AdminFinanceHistoryRepository"
  );
  const { projectAdminHistory } = await import(
    "@/modules/api/admin/private/finance/history/use-cases/projection"
  );
  const historyContext = {
    now: new Date(),
    fiscal: null,
    scopes: [{ gateway: "stripe" as const, mode: "test" as const, accountId: scope.account_id }],
  };
  const readHistory = (query: { user_id?: string; from?: string } = { user_id: users[0] }) =>
    db.$transaction((tx) => readHistoryRecords(tx, query, historyContext));
  assert.equal(
    (await readHistory()).referrals?.length,
    0,
    "reserved coverage is not granted access",
  );
  // Provider proof is a test fixture; persistence and concurrency use real PostgreSQL.
  const proof = {
    ...identity,
    applicationId: applications[0].id,
    localSubscriptionId: owner.id,
    subscriptionId: owner.gateway_subscription_id!,
    invoiceId: input.invoiceId,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    voided: true,
    amountPaid: 0 as const,
  };
  await assert.rejects(
    repo.applyInvoiceCoverage(applications[0].id, { ...proof, accountId: "acct_wrong" }),
    ReferralConflictError,
  );
  await assert.rejects(
    repo.applyInvoiceCoverage(applications[0].id, { ...proof, voided: false }),
    ReferralConflictError,
  );
  const beforeCoverage = await db.professional_subscription.findUniqueOrThrow({
    where: { id: owner.id },
  });
  const applied = await Promise.all(
    Array.from({ length: 4 }, () => repo.applyInvoiceCoverage(applications[0]!.id, proof)),
  );
  assert.ok(applied.every((value) => value.state === "applied"));
  assert.deepEqual(await dashboard.summary(profiles[0], scope.mode, scope.account_id, at(32)), {
    pending: 0,
    available: 0,
    used: 1,
  });
  assert.deepEqual(await dashboard.summary(profiles[1], scope.mode, scope.account_id, at(32)), {
    pending: 0,
    available: 0,
    used: 0,
  });
  assert.deepEqual(await dashboard.summary(profiles[0], scope.mode, "other-account", at(32)), {
    pending: 0,
    available: 0,
    used: 0,
  });
  assert.equal(new Set(applied.map((value) => value.applied_at?.getTime())).size, 1);
  const historical = await db.professional_subscription.findUniqueOrThrow({
    where: { id: owner.id },
  });
  assert.deepEqual(
    historical.current_period_end,
    beforeCoverage.current_period_end,
    "historical coverage must not grant fresh access",
  );
  historyContext.now = new Date();
  const historyRecords = await readHistory();
  const history = projectAdminHistory(historyRecords, {}, historyContext);
  assert.equal(history.items.length, 1);
  assert.equal(history.items[0].amount_cents, 0);
  assert.equal(history.items[0].financial_status, "referral_covered");
  assert.equal(
    projectAdminHistory(historyRecords, { status: "paid" }, historyContext).items.length,
    0,
  );
  assert.equal((await readHistory({ user_id: users[1] })).referrals?.length, 0);
  assert.equal(
    (
      await readHistory({
        user_id: users[0],
        from: new Date(Date.now() + day).toISOString().slice(0, 10),
      })
    ).referrals?.length,
    0,
  );
  // Reposition only this isolated fixture to exercise a currently covered cancelled cycle.
  await db.professional_referral_application.update({
    where: { id: applications[0].id },
    data: {
      state: "reserved",
      applied_at: null,
      period_start: currentStart,
      period_end: currentEnd,
    },
  });
  await db.professional_subscription.update({
    where: { id: owner.id },
    data: {
      status: "cancelada",
      collection_policy: "manual_credit_cancel_requested_v1",
      current_period_end: currentStart,
    },
  });
  assert.equal(
    await db.notification_delivery.count({
      where: { user_id: users[0], trigger_key: "professional_referral" },
    }),
    2,
    "concurrent coverage applications enqueue only one additional email",
  );
  assert.equal(
    await db.notification.count({
      where: { user_id: users[0], message_key: "professional_referral" },
    }),
    2,
  );
  await repo.applyInvoiceCoverage(applications[0].id, {
    ...proof,
    periodStart: currentStart,
    periodEnd: currentEnd,
  });
  const cancelled = await db.professional_subscription.findUniqueOrThrow({
    where: { id: owner.id },
  });
  assert.equal(cancelled.status, "cancelada");
  assert.equal(cancelled.collection_policy, "manual_credit_cancel_requested_v1");
  assert.deepEqual(cancelled.current_period_end, currentEnd);
}
