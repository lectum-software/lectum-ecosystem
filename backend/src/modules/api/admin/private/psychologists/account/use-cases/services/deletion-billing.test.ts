import assert from "node:assert/strict";
import test from "node:test";
import { closeBillingForAdminDeletion } from "./deletion-billing";

type Request = Parameters<typeof closeBillingForAdminDeletion>[0];
type Profile = Parameters<typeof closeBillingForAdminDeletion>[1];
type Dependencies = NonNullable<Parameters<typeof closeBillingForAdminDeletion>[2]>;
const request = () =>
  ({
    admin: { id: "admin-test" },
    p: { id: "profile-test" },
    b: {
      confirmation: "EXCLUIR CONTA",
      reason: "Teste de exclusao autorizada",
    },
  }) as Request;
const profile = () =>
  ({ id: "profile-test", user: { id: "user-test" }, subscriptions: [] }) as unknown as Profile;
const dependencies = () =>
  ({
    findOperations: async () => [],
    cancelPendingReferralCheckout: async () => {
      throw new Error("unexpected cancellation");
    },
  }) satisfies Dependencies;

test("deletion requires admin, confirmation and reason before accessing billing", async () => {
  for (const data of [
    { ...request(), admin: undefined },
    { ...request(), b: { ...request().b, confirmation: "CANCELAR" } },
    { ...request(), b: { ...request().b, reason: "short" } },
  ])
    assert.equal(
      (await closeBillingForAdminDeletion(data as Request, profile(), dependencies()))?.status,
      409,
    );
});

test("unknown provider outcomes cannot be erased", async () => {
  const deps = {
    ...dependencies(),
    findOperations: async () =>
      [{ psychologist_id: "profile-test", state: "review_required" }] as Awaited<
        ReturnType<Dependencies["findOperations"]>
      >,
  };
  assert.equal((await closeBillingForAdminDeletion(request(), profile(), deps))?.status, 409);
});

test("active subscriptions and ongoing trials cannot be cancelled by delete, even with old opt-in", async () => {
  for (const status of ["ativa", "cancelada", "inadimplente"]) {
    const target = profile();
    target.subscriptions = [
      { id: "sub-test", gateway_subscription_id: "remote-test", status },
    ] as Profile["subscriptions"];
    const data = request();
    data.b.close_billing = true;
    assert.equal((await closeBillingForAdminDeletion(data, target, dependencies()))?.status, 409);
  }
});

test("unstarted referral is closed with audit, without requiring a billing cancellation opt-in", async () => {
  const calls: string[] = [];
  const deps: Dependencies = {
    findOperations: async () =>
      [
        {
          id: "op-test",
          gateway: "stripe",
          kind: "checkout",
          intent: "subscription",
          subscription_id: "sub-test",
          psychologist_id: "profile-test",
          state: "processing",
          last_error_code: "referral_pending_validation",
          referral_selection: {},
        },
      ] as Awaited<ReturnType<Dependencies["findOperations"]>>,
    cancelPendingReferralCheckout: async (userId, operationId, _identity, audit) => {
      assert.equal(userId, "user-test");
      assert.equal(audit?.adminId, "admin-test");
      calls.push(operationId);
      return { cancelled: true };
    },
  };
  assert.equal(await closeBillingForAdminDeletion(request(), profile(), deps), null);
  assert.deepEqual(calls, ["op-test"]);
});

test("no billing leaves final locked anonymization to the caller", async () => {
  assert.equal(await closeBillingForAdminDeletion(request(), profile(), dependencies()), null);
});
