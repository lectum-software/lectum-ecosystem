import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

test("isolated database: separate trial ending preserves account, expires entitlement and releases deletion", {
  skip: process.env.LECTUM_REFERRAL_DB_TESTS !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55439");
  assert.equal(url.pathname, "/lectum_referral_test");
  const { default: db } = await import("@/infra/database/prisma");
  const { AdminPsychologistBillingRepository } = await import(
    "@/modules/api/admin/private/psychologists/billing/repositories/AdminPsychologistBillingRepository"
  );
  const { AdminPsychologistAccountRepository } = await import(
    "@/modules/api/admin/private/psychologists/account/repositories/AdminPsychologistAccountRepository"
  );
  const { buildAccountDto } = await import(
    "@/modules/api/admin/private/psychologists/account/use-cases/services/account-support"
  );
  const { assertNoBlockingAccountBilling } = await import(
    "@/modules/api/private/account/repositories/support/account-billing"
  );
  const tag = randomUUID().replaceAll("-", "");
  const actor = await db.admin.create({
    data: { name: "Local trial QA", email: `admin-${tag}@example.invalid` },
  });
  const users: string[] = [];
  const profiles: string[] = [];
  const now = Date.now();
  const day = 86400000;
  try {
    for (const suffix of ["owner", "recipient"]) {
      const user = await db.user.create({
        data: {
          name: "Local trial QA",
          email: `${suffix}-${tag}@example.invalid`,
          role: "psicologo",
          active: true,
        },
      });
      users.push(user.id);
      const profile = await db.psychologist_profile.create({ data: { user_id: user.id } });
      profiles.push(profile.id);
    }
    const plan = await db.subscription_plan.findFirstOrThrow({
      where: { slug: "profissional", active: true, deleted: false },
    });
    const local = await db.professional_subscription.create({
      data: {
        psychologist_id: profiles[1],
        plan_id: plan.id,
        status: "cancelada",
        source: "stripe",
        gateway: "stripe",
        gateway_mode: "test",
        gateway_account_id: `acct_${tag}`,
        gateway_subscription_id: `sub_${tag}`,
        current_period_end: new Date(now + 29 * day),
        collection_policy: "manual_credit_cancel_requested_v1",
      },
      include: { plan: true },
    });
    const code = await db.professional_referral_code.create({
      data: { owner_id: profiles[0], code: `QA1${tag.slice(0, 10).toUpperCase()}` },
    });
    const registration = await db.professional_referral_registration.create({
      data: {
        code_id: code.id,
        referrer_id: profiles[0],
        recipient_id: profiles[1],
        subscription_id: local.id,
        recipient_cpf_hash: tag.repeat(2),
        recipient_crp_hash: tag.repeat(2),
        gateway: "stripe",
        mode: "test",
        account_id: `acct_${tag}`,
        terms_version: "test-v1",
        accepted_at: new Date(now - day),
        state: "trial",
        trial_started_at: new Date(now - day),
        trial_ends_at: new Date(now + 29 * day),
        qualification_ends_at: new Date(now + 89 * day),
        validation_source: "admin_approved",
        validation_reference: "qa",
      },
    });
    const accounts = new AdminPsychologistAccountRepository();
    const before = await accounts.findPsychologist(profiles[1]);
    assert.ok(before);
    assert.equal(
      buildAccountDto(before).capabilities.can_delete_account,
      false,
      "cancelled renewal still retains trial",
    );
    await assert.rejects(db.$transaction((tx) => assertNoBlockingAccountBilling(tx, users[1])));
    const repository = new AdminPsychologistBillingRepository();
    const input = {
      immediate: true,
      referralTrialId: registration.id,
      gatewaySubscriptionId: local.gateway_subscription_id!,
      subscription: local,
      audit: {
        adminId: actor.id,
        reason: "Teste local de encerramento",
        changedFields: ["Fim dos beneficios"],
        metadata: {},
        safeBefore: {},
        safeAfter: {},
        targetId: users[1],
      },
    };
    // The provider has already confirmed cancellation; this test exercises the real local transaction.
    await assert.rejects(
      repository.cancelSubscription({
        ...input,
        audit: { ...input.audit, adminId: "missing-admin" },
      }),
    );
    assert.equal(
      (
        await db.professional_referral_registration.findUniqueOrThrow({
          where: { id: registration.id },
        })
      ).state,
      "trial",
      "audit failure rolls everything back",
    );
    const ended = await repository.cancelSubscription(input);
    assert.equal(ended.status, "cancelada");
    assert.ok(ended.current_period_end! <= new Date());
    const afterTrial = await db.professional_referral_registration.findUniqueOrThrow({
      where: { id: registration.id },
    });
    assert.equal(afterTrial.state, "expired");
    assert.deepEqual(
      afterTrial.trial_ends_at,
      registration.trial_ends_at,
      "preserves qualification history",
    );
    assert.equal((await db.user.findUniqueOrThrow({ where: { id: users[1] } })).deleted, false);
    assert.ok(
      await db.professional_subscription.findFirst({
        where: { psychologist_id: profiles[1], status: "ativa", plan: { slug: "gratuito" } },
      }),
    );
    assert.equal(
      await db.professional_referral_credit.count({ where: { registration_id: registration.id } }),
      0,
    );
    assert.equal(
      await db.admin_activity_log.count({
        where: { admin_id: actor.id, action: "psychologist_referral_trial_ended" },
      }),
      1,
    );
    await db.$transaction((tx) => assertNoBlockingAccountBilling(tx, users[1]));
    const after = await accounts.findPsychologist(profiles[1]);
    assert.ok(after);
    assert.equal(buildAccountDto(after).capabilities.can_delete_account, true);
  } finally {
    await db.professional_referral_registration.deleteMany({
      where: { recipient_id: { in: profiles } },
    });
    await db.professional_referral_code.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.professional_subscription.deleteMany({ where: { psychologist_id: { in: profiles } } });
    await db.psychologist_profile.deleteMany({ where: { id: { in: profiles } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.admin.delete({ where: { id: actor.id } });
    await db.$disconnect();
  }
});
