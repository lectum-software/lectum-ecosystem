import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { isStripeReferralOnboardingPending } from "../../../../../utils/stripe-billing.ts";

const source = readFileSync(new URL("./use-stripe-operation.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function harness({
  state = "processing",
  kind = "checkout",
  referral = "pending_validation",
  billing = {},
  fail = false,
} = {}) {
  const paths = { completion: "/complete", cfp: "/cfp", billingAddress: "/address" };
  const navigations = [];
  const counters = { completed: 0, billing: 0 };
  const operation = { id: "operation-123456", kind, state, referral_status: referral };
  const exports = {};
  const mutation = { mutateAsync: async () => ({ operation }), reset() {} };
  const modules = {
    react: {
      useCallback: (fn) => fn,
      useEffect() {},
      useRef: (current) => ({ current }),
      useState: (value) => [value, () => {}],
    },
    "next/navigation": { useRouter: () => ({ replace: (path) => navigations.push(path) }) },
    "@/api/callers/psychologist-billing/stripe": {
      useStripeBillingOperations: () => ({ confirm: mutation }),
    },
    "@/api/req/privacy": { capturePrivacyCheckout: async () => {} },
    "@/api/req/psychologist-billing": {
      getPsychologistBillingCurrent: async () => {
        counters.billing++;
        if (fail) throw new Error("network");
        return billing;
      },
    },
    "@/hooks/redux": { useAppSelector: () => 1 },
    "@/utils/admin-view-as": { isAdminViewAsReadOnlyError: () => false },
    "@/utils/billing-error": {
      getBillingPublicErrorMessage: () => "",
      getBillingMutationErrorMessage: () => "retry",
    },
    "@/utils/stripe-billing": {
      isStripeReferralOnboardingPending,
      canRetryStripeBillingOperation: () => false,
      stripeBillingConfirmationKind: () => null,
      stripeBillingOperationErrorCode: () => null,
    },
    "@/utils/psychologist-onboarding": {
      isProfessionalSubscriptionActive: (current) => current?.active === true,
      PSYCHOLOGIST_ONBOARDING_PATHS: paths,
    },
  };
  vm.runInNewContext(compiled, {
    exports,
    require: (id) => {
      assert.ok(modules[id], id);
      return modules[id];
    },
  });
  // biome-ignore lint/correctness/useHookAtTopLevel: isolated hook runner supplies deterministic React primitives.
  const hook = exports.useStripeOperation({
    kind,
    initialOperation: operation,
    onComplete: async () => {
      counters.completed++;
      return true;
    },
  });
  return { hook, navigations, counters };
}

test("confirmed referral advances to address, then registry, without marking payment complete", async () => {
  for (const complete of [false, true]) {
    const h = harness({
      billing: { referral_registration_pending: true, billing_address_complete: complete },
    });
    await h.hook.verify(true);
    await h.hook.verify();
    assert.deepEqual(h.navigations, [complete ? "/cfp" : "/address"]);
    assert.equal(h.counters.completed, 0);
    assert.equal(h.counters.billing, 1);
  }
});

test("fresh active subscription resumes normal completion", async () => {
  const h = harness({ billing: { current: { active: true } } });
  await h.hook.verify();
  assert.deepEqual(h.navigations, ["/complete"]);
});

test("unconfirmed, failed, ordinary and card-update operations never enter referral onboarding", async () => {
  for (const options of [
    { state: "requires_confirmation" },
    { state: "failed" },
    { state: "review_required" },
    { referral: null },
    { kind: "payment_method" },
  ]) {
    const h = harness(options);
    await h.hook.verify();
    assert.deepEqual(h.navigations, []);
    assert.equal(h.counters.billing, 0);
  }
  const h = harness({ state: "complete", referral: null });
  await h.hook.verify();
  assert.equal(h.counters.completed, 1);
});

test("missing capability or network failure does not advance and remains retryable", async () => {
  for (const options of [{}, { fail: true }]) {
    const h = harness(options);
    assert.equal(await h.hook.verify(), null);
    assert.equal(await h.hook.verify(), null);
    assert.deepEqual(h.navigations, []);
    assert.equal(h.counters.billing, 2);
  }
});
