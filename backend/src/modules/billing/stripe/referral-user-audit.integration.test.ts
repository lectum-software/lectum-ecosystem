import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

test("referral panel distinguishes an explicit user cancellation from unattributed historical cancellation", {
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
  const { cancelPendingReferralCheckout } = await import("./referral-checkout-cancellation");
  const tag = randomUUID().replaceAll("-", "");
  const identity = { mode: "test" as const, accountId: `acct_${tag}` };
  const user = await db.user.create({
    data: { name: "Local referral audit", email: `${tag}@example.invalid`, role: "psicologo" },
  });
  const profile = await db.psychologist_profile.create({ data: { user_id: user.id } });
  try {
    const empty = await readReferral(profile.id);
    assert.equal(empty?.status, "Sem indicação recebida");
    assert.deepEqual(empty?.history, []);
    const plan = await db.subscription_plan.findFirstOrThrow({
      where: { slug: "profissional", deleted: false },
    });
    const local = await db.professional_subscription.create({
      data: {
        psychologist_id: profile.id,
        plan_id: plan.id,
        source: "stripe",
        gateway: "stripe",
        gateway_mode: identity.mode,
        gateway_account_id: identity.accountId,
        collection_policy: "manual_credit_v1",
      },
    });
    const operation = await db.billing_operation.create({
      data: {
        user_id: user.id,
        psychologist_id: profile.id,
        subscription_id: local.id,
        gateway: "stripe",
        mode: identity.mode,
        account_id: identity.accountId,
        kind: "checkout",
        intent: "subscription",
        request_key: tag,
        state: "requires_confirmation",
        referral_selection: { create: { code: "LOCAL2TST", terms_version: "test" } },
      },
    });
    assert.equal(
      (await readReferral(profile.id))?.next_step,
      "Confirmar cartão e aceite das regras",
    );
    await cancelPendingReferralCheckout(user.id, operation.id, identity);
    const cancelled = await readReferral(profile.id);
    assert.equal(cancelled?.status, "Solicitação cancelada pelo usuário antes do início");
    assert.equal(cancelled?.cancel_operation_id, null);
    assert.match(cancelled?.history[0].label ?? "", /pelo usuário/);
    const action = await db.professional_referral_action.findFirstOrThrow({
      where: { recipient_id: profile.id },
    });
    assert.equal(action.actor_id, user.id);
    await cancelPendingReferralCheckout(user.id, operation.id, identity);
    assert.equal(
      await db.professional_referral_action.count({ where: { recipient_id: profile.id } }),
      1,
    );
    await db.professional_referral_action.deleteMany({ where: { recipient_id: profile.id } });
    assert.match((await readReferral(profile.id))?.status ?? "", /responsável não registrado/);
  } finally {
    await db.professional_referral_action.deleteMany({ where: { recipient_id: profile.id } });
    await db.professional_referral_checkout.deleteMany({
      where: { operation: { psychologist_id: profile.id } },
    });
    await db.billing_operation.deleteMany({ where: { psychologist_id: profile.id } });
    await db.professional_subscription.deleteMany({ where: { psychologist_id: profile.id } });
    await db.psychologist_profile.delete({ where: { id: profile.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
