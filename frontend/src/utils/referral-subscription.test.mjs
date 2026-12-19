import assert from "node:assert/strict";
import "../../scripts/register-source-modules.mjs";
import test from "node:test";

const {
  blocksReferralUpgrade,
  hasReferralTrialScreen,
  referralEffectiveSubscription,
  referralSubscriptionCopy,
} = await import("./referral-subscription.ts");

test("an expired trial's payment contract cannot masquerade as professional access", () => {
  const pending = { status: "inativa", source: "stripe", plan: { slug: "profissional" } };
  const referral = { state: "payment_review", blocks_upgrade: true };
  assert.equal(referralEffectiveSubscription(pending, referral), null);
  const paid = { ...pending, status: "ativa", current_period_end: "2099-01-01" };
  assert.equal(referralEffectiveSubscription(paid, { state: "converted" }), paid);
  assert.equal(
    referralEffectiveSubscription({ ...paid, status: "cancelada" }, { state: "converted" }).status,
    "cancelada",
  );
  assert.equal(referralEffectiveSubscription(pending), pending);
});

test("pending and active trials replace the subscription screen", () => {
  for (const state of [
    "card",
    "address",
    "whatsapp",
    "registry",
    "processing",
    "review",
    "active",
    "active_no_renewal",
  ]) {
    assert.equal(hasReferralTrialScreen({ state }), true);
    assert.equal(blocksReferralUpgrade({ referral: { state, blocks_upgrade: true } }), true);
  }
});
test("ended or converted trials return to the effective plan and do not retain trial fields", () => {
  for (const state of ["ended_by_admin", "ended", "cancelled", "converted", "payment_review"])
    assert.equal(hasReferralTrialScreen({ state }), false);
  assert.equal(hasReferralTrialScreen(null), false);
  assert.equal(blocksReferralUpgrade({ referral: { blocks_upgrade: false } }), false);
  assert.equal(blocksReferralUpgrade({ referral_registration_pending: true }), true);
});
test("copy distinguishes confirmation from real access without advertising paid activation", () => {
  assert.match(referralSubscriptionCopy({ state: "review" }).title, /não concluída/);
  assert.match(referralSubscriptionCopy({ state: "processing" }).title, /teste grátis/);
  assert.match(
    referralSubscriptionCopy({ state: "active_no_renewal", renewal_cancelled_by_user: true })
      .notice,
    /por você/,
  );
  assert.equal(
    referralSubscriptionCopy({ state: "whatsapp" }).action.href,
    "/app/profissional/whatsapp/verificar",
  );
});
