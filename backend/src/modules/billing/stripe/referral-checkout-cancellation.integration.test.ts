import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

test("isolated PostgreSQL fences pre-activation cancellation, preserves history and releases deletion", {
  skip: process.env.LECTUM_REFERRAL_DB_TESTS !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/lectum_referral_test");
  const { default: prisma } = await import("@/infra/database/prisma");
  const { cancelPendingReferralCheckout } = await import("./referral-checkout-cancellation");
  const { readReferral } = await import(
    "@/modules/api/admin/private/psychologists/billing/use-cases/referral"
  );
  const { hasOpenBillingOperation, assertNoBlockingAccountBilling } = await import(
    "@/modules/api/private/account/repositories/support/account-billing"
  );
  const { StripeBillingRepository } = await import("./repository");
  const { pendingReferralRegistration } = await import(
    "@/modules/billing/referrals/pending-registration"
  );
  const { billingAddressAccess } = await import("@/modules/billing/invoices/address-access");
  const { currentReferralState } = await import("@/modules/billing/referrals/current-state");
  const { StripeCollectionRepository } = await import("./collection-repository");
  const { AdminPsychologistAccountRepository } = await import(
    "@/modules/api/admin/private/psychologists/account/repositories/AdminPsychologistAccountRepository"
  );
  const { buildAccountDto } = await import(
    "@/modules/api/admin/private/psychologists/account/use-cases/services/account-support"
  );
  const tag = randomUUID().replaceAll("-", "");
  const actor = await prisma.admin.create({
    data: { name: "Local admin fixture", email: `admin-${tag}@example.invalid` },
  });
  const identity = { mode: "test" as const, accountId: `acct_cancel${tag}` };
  process.env.NODE_ENV = "test";
  process.env.BASE = "http://127.0.0.1:3333";
  process.env.STRIPE_ENV = "test";
  process.env.STRIPE_ACCOUNT_ID = identity.accountId;
  process.env.STRIPE_SECRET_KEY = "sk_test_localfixture";
  process.env.STRIPE_PUBLISHABLE_KEY = "pk_test_localfixture";
  delete process.env.STRIPE_WEBHOOK_SECRET;
  const user = await prisma.user.create({
    data: {
      name: "Local cancellation fixture",
      email: `${tag}@example.invalid`,
      role: "psicologo",
    },
  });
  const profile = await prisma.psychologist_profile.create({ data: { user_id: user.id } });
  const plan = await prisma.subscription_plan.findFirstOrThrow({
    where: { slug: "profissional", deleted: false },
  });
  const local = await prisma.professional_subscription.create({
    data: {
      psychologist_id: profile.id,
      plan_id: plan.id,
      status: "inativa",
      source: "stripe",
      gateway: "stripe",
      gateway_mode: identity.mode,
      gateway_account_id: identity.accountId,
      collection_policy: "manual_credit_v1",
    },
  });
  const operation = await prisma.billing_operation.create({
    data: {
      user_id: user.id,
      psychologist_id: profile.id,
      subscription_id: local.id,
      gateway: "stripe",
      mode: identity.mode,
      account_id: identity.accountId,
      kind: "checkout",
      intent: "subscription",
      request_key: randomUUID(),
      state: "processing",
      last_error_code: "referral_pending_validation",
      provider_setup_intent_id: `seti_${tag}`,
      provider_payment_method_id: `pm_${tag}`,
      referral_selection: {
        create: { code: "LOCAL2TST", terms_version: "professional-referrals-v1" },
      },
    },
  });
  let codeId: string | undefined;
  try {
    // A failed resume before identity validation must not release the onboarding gate.
    await prisma.billing_operation.update({
      where: { id: operation.id },
      data: { state: "review_required", last_error_code: "checkout_resume_unresolved" },
    });
    assert.equal(await pendingReferralRegistration(user.id, profile.id), true);
    assert.equal((await billingAddressAccess(user.id)).referralPending, true);
    const review = await currentReferralState(user.id);
    assert.equal(review?.state, "review");
    assert.equal(review?.blocks_upgrade, true);
    assert.equal(review?.cancel_operation_id, operation.id);
    assert.equal(review?.trial_started_at, null);
    assert.equal(await currentReferralState("another-user"), null);
    assert.equal((await readReferral(profile.id))?.status, "Situação da indicação em verificação");
    const referrerUser = await prisma.user.create({
      data: { name: "Local referrer", email: `referrer-${tag}@example.invalid`, role: "psicologo" },
    });
    const referrerProfile = await prisma.psychologist_profile.create({
      data: { user_id: referrerUser.id, cpf: "529.982.247-25" },
    });
    const identityCode = await prisma.professional_referral_code.create({
      data: { owner_id: referrerProfile.id, code: tag.slice(0, 16).toUpperCase() },
    });
    try {
      await prisma.professional_referral_checkout.update({
        where: { operation_id: operation.id },
        data: { code: identityCode.code },
      });
      await prisma.psychologist_profile.update({
        where: { id: profile.id },
        data: { cpf: "52998224725" },
      });
      const blocked = await readReferral(profile.id);
      assert.equal(
        blocked?.status,
        "Indicação não permitida: indicador e indicado possuem o mesmo CPF",
      );
      assert.equal(
        blocked?.next_step,
        "Cancelar a solicitação do teste grátis; autoindicação não é permitida",
      );
      assert.equal(blocked?.cancel_operation_id, operation.id);
      const userBlocked = await currentReferralState(user.id);
      assert.equal(userBlocked?.block_reason, "same_cpf");
      assert.equal(userBlocked?.cancel_operation_id, operation.id);
      assert.equal(userBlocked?.blocks_upgrade, true);
      assert.equal(JSON.stringify(userBlocked).includes("52998224725"), false);
      assert.equal(JSON.stringify(userBlocked).includes("529.982.247-25"), false);
      assert.equal(JSON.stringify(blocked).includes("52998224725"), false);
      assert.equal(JSON.stringify(blocked).includes("529.982.247-25"), false);
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { state: "failed", last_error_code: "referral_checkout_cancelled" },
      });
      assert.match((await readReferral(profile.id))!.status, /^Solicitação cancelada/);
      assert.equal((await currentReferralState(user.id))?.block_reason, null);
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { state: "review_required", last_error_code: "checkout_resume_unresolved" },
      });
    } finally {
      await prisma.psychologist_profile.update({ where: { id: profile.id }, data: { cpf: null } });
      await prisma.professional_referral_checkout.update({
        where: { operation_id: operation.id },
        data: { code: "LOCAL2TST" },
      });
      await prisma.professional_referral_code.delete({ where: { id: identityCode.id } });
      await prisma.psychologist_profile.delete({ where: { id: referrerProfile.id } });
      await prisma.user.delete({ where: { id: referrerUser.id } });
    }
    assert.ok(
      !(await new StripeCollectionRepository().contracts(identity, undefined, [local.id])).some(
        (item) => item.id === local.id,
      ),
    );
    assert.equal(await pendingReferralRegistration("another-user", profile.id), false);
    for (const state of ["complete", "failed", "expired"] as const) {
      await prisma.billing_operation.update({ where: { id: operation.id }, data: { state } });
      assert.equal(await pendingReferralRegistration(user.id, profile.id), false);
    }
    await prisma.billing_operation.update({
      where: { id: operation.id },
      data: { state: "review_required" },
    });
    for (const field of ["provider_setup_intent_id", "provider_payment_method_id"] as const) {
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { [field]: null },
      });
      assert.equal(await pendingReferralRegistration(user.id, profile.id), false);
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { [field]: operation[field] },
      });
    }
    process.env.STRIPE_ACCOUNT_ID = "another-account";
    assert.equal(await currentReferralState(user.id), null);
    assert.equal(await pendingReferralRegistration(user.id, profile.id), false);
    process.env.STRIPE_ACCOUNT_ID = identity.accountId;
    assert.equal(await pendingReferralRegistration(user.id, profile.id), true);
    for (const field of [
      "provider_subscription_id",
      "provider_intent_id",
      "provider_invoice_id",
    ] as const) {
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { [field]: "remote" },
      });
      assert.equal(await pendingReferralRegistration(user.id, profile.id), false);
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { [field]: null },
      });
    }
    await prisma.billing_operation.update({
      where: { id: operation.id },
      data: { state: "processing", last_error_code: "referral_pending_validation" },
    });
    const cancel = () => cancelPendingReferralCheckout(user.id, operation.id, identity);
    const pendingPanel = await readReferral(profile.id);
    assert.ok(pendingPanel);
    assert.equal(pendingPanel.code, "LOCAL2TST");
    assert.equal(pendingPanel.cancel_operation_id, operation.id);
    assert.equal(pendingPanel.next_step, "Concluir endereço de faturamento");
    assert.equal(pendingPanel.history[0].label, "Código vinculado ao cadastro");
    assert.equal(pendingPanel.trial_started_at, null);
    assert.equal(await readReferral("missing-profile"), null);
    const unchanged = async () =>
      assert.equal(
        (await prisma.billing_operation.findUniqueOrThrow({ where: { id: operation.id } })).state,
        "processing",
      );
    assert.equal(await hasOpenBillingOperation(user.id), true);
    const record = await new AdminPsychologistAccountRepository().findPsychologist(profile.id);
    assert.ok(record);
    const dto = buildAccountDto(record, await hasOpenBillingOperation(user.id));
    assert.equal(dto.capabilities.can_delete_account, false);
    assert.match(dto.delete_blocked_reason ?? "", /pendente/);
    await assert.rejects(prisma.$transaction((tx) => assertNoBlockingAccountBilling(tx, user.id)));
    await assert.rejects(cancelPendingReferralCheckout("another-user", operation.id, identity));
    await assert.rejects(
      cancelPendingReferralCheckout(user.id, operation.id, { ...identity, mode: "live" }),
    );
    await assert.rejects(
      cancelPendingReferralCheckout(user.id, operation.id, { ...identity, accountId: "other" }),
    );
    for (const field of [
      "provider_subscription_id",
      "provider_intent_id",
      "provider_invoice_id",
    ] as const) {
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { [field]: "external-reference" },
      });
      await assert.rejects(cancel());
      await unchanged();
      await prisma.billing_operation.update({
        where: { id: operation.id },
        data: { [field]: null },
      });
    }
    const repository = new StripeBillingRepository();
    const claimed = await repository.claimOperation(
      await prisma.billing_operation.findUniqueOrThrow({ where: { id: operation.id } }),
    );
    assert.ok(claimed);
    await assert.rejects(cancel());
    await repository.finishOperation(operation.id, claimed.lease_token, {});
    const code = await prisma.professional_referral_code.create({
      data: { owner_id: `owner_${tag}`, code: tag.slice(0, 16).toUpperCase() },
    });
    codeId = code.id;
    const registration = await prisma.professional_referral_registration.create({
      data: {
        code_id: code.id,
        referrer_id: code.owner_id,
        recipient_id: profile.id,
        recipient_cpf_hash: tag.repeat(2),
        recipient_crp_hash: tag.repeat(2),
        subscription_id: local.id,
        gateway: "stripe",
        mode: identity.mode,
        account_id: identity.accountId,
        terms_version: "professional-referrals-v1",
        accepted_at: new Date(),
        state: "activating",
      },
    });
    await assert.rejects(cancel());
    await prisma.professional_referral_registration.update({
      where: { id: registration.id },
      data: { state: "pending_validation" },
    });
    const beforeActivation = await readReferral(profile.id);
    assert.equal(beforeActivation?.cancel_operation_id, operation.id);
    await assert.rejects(
      cancelPendingReferralCheckout(user.id, operation.id, identity, {
        adminId: "missing-admin",
        reason: "Teste de auditoria transacional",
      }),
    );
    await unchanged();
    await prisma.billing_operation.update({
      where: { id: operation.id },
      data: { state: "review_required", last_error_code: "checkout_resume_unresolved" },
    });
    // A failed resume is safe only before the durable activation marker.
    await prisma.professional_referral_registration.update({
      where: { id: registration.id },
      data: { state: "activating" },
    });
    await assert.rejects(cancel());
    await prisma.professional_referral_registration.update({
      where: { id: registration.id },
      data: { state: "pending_validation" },
    });
    const adminCancel = () =>
      cancelPendingReferralCheckout(user.id, operation.id, identity, {
        adminId: actor.id,
        reason: "Remover indicação de cadastro de teste",
      });
    assert.deepEqual(await Promise.all([adminCancel(), adminCancel()]), [
      { cancelled: true },
      { cancelled: true },
    ]);
    assert.equal(await hasOpenBillingOperation(user.id), false);
    assert.equal(await pendingReferralRegistration(user.id, profile.id), false);
    const cancelledPanel = await readReferral(profile.id);
    assert.equal(cancelledPanel?.status, "Solicitação cancelada pelo admin antes do início");
    assert.equal(cancelledPanel?.cancel_operation_id, null);
    assert.equal(cancelledPanel?.next_step, "Nenhuma pendência desta solicitação");
    assert.match(cancelledPanel?.history[0].label ?? "", /pelo admin/);
    assert.equal(cancelledPanel?.history[0].reason, "Remover indicação de cadastro de teste");
    assert.ok(
      cancelledPanel?.history.every(
        (event, index, events) => index === 0 || events[index - 1].at >= event.at,
      ),
    );
    assert.equal(
      await prisma.admin_activity_log.count({
        where: {
          admin_id: actor.id,
          action: "psychologist_referral_checkout_cancelled",
          target_id: user.id,
        },
      }),
      1,
    );
    const after = await new AdminPsychologistAccountRepository().findPsychologist(profile.id);
    assert.ok(after);
    assert.equal(
      buildAccountDto(after, await hasOpenBillingOperation(user.id)).capabilities
        .can_delete_account,
      true,
    );
    await prisma.$transaction((tx) => assertNoBlockingAccountBilling(tx, user.id));
    assert.equal(await repository.claimOperation(operation), null);
    assert.equal(
      (await prisma.professional_subscription.findUniqueOrThrow({ where: { id: local.id } }))
        .status,
      "cancelada",
    );
    const retained = await prisma.professional_referral_registration.findUniqueOrThrow({
      where: { id: registration.id },
    });
    assert.equal(retained.state, "cancelled");
    assert.equal(retained.recipient_cpf_hash, tag.repeat(2));
    assert.ok(
      await prisma.professional_referral_checkout.findUnique({
        where: { operation_id: operation.id },
      }),
    );
    // Also cover the pre-CPF/CRP case, which has consent but no registration yet.
    await prisma.professional_referral_registration.delete({ where: { id: registration.id } });
    await prisma.professional_subscription.update({
      where: { id: local.id },
      data: { status: "inativa" },
    });
    await prisma.billing_operation.update({
      where: { id: operation.id },
      data: {
        state: "review_required",
        last_error_code: "checkout_resume_unresolved",
        provider_payment_method_id: null,
        completed_at: null,
      },
    });
    const { referralDeletionReadiness } = await import("./referral-checkout-cancellation");
    assert.deepEqual(await referralDeletionReadiness(user.id, profile.id), {
      hasOpen: true,
      canClose: true,
    });
    const { deleteAdminPsychologistAccount } = await import(
      "@/modules/api/admin/private/psychologists/account/use-cases/services/status-sessions"
    );
    const result = await deleteAdminPsychologistAccount({
      admin: actor,
      p: { id: profile.id },
      b: {
        confirmation: "EXCLUIR CONTA",
        reason: "Excluir cadastro local com indicacao nao iniciada",
      },
    } as Parameters<typeof deleteAdminPsychologistAccount>[0]);
    assert.equal(result.status, 200);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).deleted, true);
    assert.equal(
      (await prisma.psychologist_profile.findUniqueOrThrow({ where: { id: profile.id } })).deleted,
      true,
    );
    assert.equal(await hasOpenBillingOperation(user.id), false);
  } finally {
    await prisma.professional_referral_action.deleteMany({ where: { recipient_id: profile.id } });
    await prisma.professional_referral_registration.deleteMany({
      where: { subscription_id: local.id },
    });
    if (codeId) await prisma.professional_referral_code.delete({ where: { id: codeId } });
    await prisma.professional_referral_checkout.deleteMany({
      where: { operation_id: operation.id },
    });
    await prisma.billing_operation.delete({ where: { id: operation.id } });
    await prisma.professional_subscription.delete({ where: { id: local.id } });
    await prisma.psychologist_profile.delete({ where: { id: profile.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.admin.delete({ where: { id: actor.id } });
    await prisma.$disconnect();
  }
});
