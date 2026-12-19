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
  const { readReferral } = await import(
    "@/modules/api/admin/private/psychologists/billing/use-cases/referral"
  );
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
  const { grantProfessionalSubscription } = await import(
    "@/operations/subscriptions/grant-professional-subscription-service"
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
    const initialPanel = await readReferral(profiles[1]);
    assert.match(initialPanel?.status ?? "", /Teste grátis vigente/);
    assert.match(initialPanel?.status ?? "", /responsável não registrado/);
    assert.equal(initialPanel?.code, code.code);
    assert.equal(initialPanel?.cancel_operation_id, null);
    const { SubscriptionRepository } = await import(
      "@/modules/api/private/psychologist/billing/subscription/repositories/SubscriptionRepository"
    );
    await db.professional_subscription.update({
      where: { id: local.id },
      data: { status: "ativa" },
    });
    await new SubscriptionRepository().cancelSubscription({
      subscriptionId: local.id,
      gatewaySubscriptionId: local.gateway_subscription_id!,
    });
    const userPanel = await readReferral(profiles[1]);
    assert.match(userPanel?.status ?? "", /pelo usuário/);
    assert.equal(
      userPanel?.history[0].label,
      "Renovação cancelada pelo usuário; teste mantido até o fim do período",
    );
    const before = await accounts.findPsychologist(profiles[1]);
    assert.ok(before);
    assert.equal(
      buildAccountDto(before).capabilities.can_delete_account,
      false,
      "cancelled renewal still retains trial",
    );
    await assert.rejects(db.$transaction((tx) => assertNoBlockingAccountBilling(tx, users[1])));
    const repository = new AdminPsychologistBillingRepository();
    const grantCourtesy = () =>
      grantProfessionalSubscription({
        actor: "Local trial QA",
        psychologistProfileId: profiles[1],
        days: 30,
      });
    for (const state of ["trial", "cancelled"] as const) {
      await db.professional_referral_registration.update({
        where: { id: registration.id },
        data: { state },
      });
      assert.equal(await repository.hasOngoingReferralTrial(profiles[1]), true);
      await assert.rejects(grantCourtesy(), /referral_trial_blocks_admin_grant/);
    }
    await db.professional_referral_registration.update({
      where: { id: registration.id },
      data: {
        trial_started_at: new Date(now - 31 * day),
        trial_ends_at: new Date(now - day),
        qualification_ends_at: new Date(now + 59 * day),
      },
    });
    assert.equal(await repository.hasOngoingReferralTrial(profiles[1]), false);
    await db.professional_subscription.update({
      where: { id: local.id },
      data: { status: "ativa" },
    });
    await assert.rejects(grantCourtesy(), /external_billing_subscription_blocks_admin_grant/);
    await db.professional_subscription.update({
      where: { id: local.id },
      data: { status: "cancelada" },
    });
    const expiredGrant = await grantCourtesy();
    assert.equal(expiredGrant.subscription.source, "admin_grant");
    await db.professional_subscription.update({
      where: { id: expiredGrant.subscription.id },
      data: { status: "cancelada" },
    });
    await db.professional_referral_registration.update({
      where: { id: registration.id },
      data: {
        state: "trial",
        trial_started_at: registration.trial_started_at,
        trial_ends_at: registration.trial_ends_at,
        qualification_ends_at: registration.qualification_ends_at,
      },
    });
    const input = {
      immediate: true,
      referralTrialId: registration.id,
      gatewaySubscriptionId: local.gateway_subscription_id!,
      subscription: local,
      audit: {
        adminId: actor.id,
        reason: "Teste local de encerramento",
        changedFields: ["Fim dos beneficios"],
        metadata: { subscription_id: local.id },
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
    const endedPanel = await readReferral(profiles[1]);
    assert.equal(endedPanel?.status, "Teste encerrado pelo admin durante o período grátis");
    assert.equal(endedPanel?.history[0].reason, "Teste local de encerramento");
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
    assert.equal(await repository.hasOngoingReferralTrial(profiles[1]), false);
    const endedGrant = await grantCourtesy();
    assert.equal(endedGrant.subscription.source, "admin_grant");
  } finally {
    await db.professional_referral_action.deleteMany({ where: { recipient_id: { in: profiles } } });
    await db.professional_registry_check.deleteMany({
      where: { psychologist_id: { in: profiles } },
    });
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
