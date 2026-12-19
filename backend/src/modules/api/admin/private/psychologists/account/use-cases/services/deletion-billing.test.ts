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
      close_billing: true,
      confirmation: "EXCLUIR CONTA",
      reason: "Teste de exclusao autorizada",
    },
  }) as Request;
const profile = () =>
  ({
    id: "profile-test",
    user: { id: "user-test" },
    subscriptions: [],
  }) as unknown as Profile;
const dependencies = () =>
  ({
    findOperations: async () => [],
    cancelPendingReferralCheckout: async () => {
      throw new Error("unexpected pending cancellation");
    },
    cancelSubscription: async () => {
      throw new Error("unexpected remote cancellation");
    },
  }) satisfies Dependencies;

test("deletion requires admin, explicit opt-in, confirmation and reason before accessing billing", async () => {
  for (const data of [
    { ...request(), admin: undefined },
    { ...request(), b: { ...request().b, close_billing: false } },
    { ...request(), b: { ...request().b, confirmation: "CANCELAR" } },
    { ...request(), b: { ...request().b, reason: "short" } },
  ]) {
    const deps = {
      ...dependencies(),
      findOperations: async () => {
        throw new Error("unexpected read");
      },
    };
    assert.equal(
      (await closeBillingForAdminDeletion(data as Request, profile(), deps))?.status,
      409,
    );
  }
});

test("unknown provider outcomes are not erased or cancelled locally", async () => {
  const deps = {
    ...dependencies(),
    findOperations: async () =>
      [{ psychologist_id: "profile-test", state: "review_required" }] as Awaited<
        ReturnType<Dependencies["findOperations"]>
      >,
  };
  assert.equal((await closeBillingForAdminDeletion(request(), profile(), deps))?.status, 409);
});

test("remote subscriptions are cancelled immediately in order and failures preserve the account", async () => {
  const target = profile();
  target.subscriptions = [
    { id: "sub-one", gateway_subscription_id: "remote-one" },
    { id: "sub-two", gateway_subscription_id: "remote-two" },
  ] as Profile["subscriptions"];
  const calls: string[] = [];
  const failure = { status: 502, success: false, error: "provider unavailable" };
  const deps = {
    ...dependencies(),
    cancelSubscription: async (data: Parameters<Dependencies["cancelSubscription"]>[0]) => {
      assert.equal(data.b.mode, "immediate");
      assert.equal(data.b.confirmation, "ENCERRAR AGORA");
      assert.equal(data.admin.id, "admin-test");
      calls.push(data.b.subscription_id);
      return failure;
    },
  };
  assert.equal(await closeBillingForAdminDeletion(request(), target, deps), failure);
  assert.deepEqual(calls, ["sub-one"]);
  deps.cancelSubscription = async (data) => {
    calls.push(data.b.subscription_id);
    return { status: 200, success: true, error: "" };
  };
  assert.equal(await closeBillingForAdminDeletion(request(), target, deps), null);
  assert.deepEqual(calls, ["sub-one", "sub-one", "sub-two"]);
});

test("no billing leaves final locked anonymization to the caller", async () => {
  assert.equal(await closeBillingForAdminDeletion(request(), profile(), dependencies()), null);
});
