import assert from "node:assert/strict";
import test from "node:test";
import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import { FinancialLedgerRepository } from "../stripe/financial-ledger/repository";
import { ReferralRegistrationRepository } from "./registration-repository";
import { registerStripeReferralCheckout } from "./registration-service";
import { ReferralConflictError } from "./repository";
import { REFERRAL_TERMS_VERSION } from "./trial-policy";

test("confirmed referral card waits for identity and resumes admission without charging", async (t) => {
  function stub<T extends object, K extends keyof T, F extends (...args: never[]) => unknown>(
    target: T,
    name: K,
    implementation: F,
  ) {
    const original = target[name];
    const replacement = t.mock.fn(implementation);
    target[name] = replacement as T[K];
    t.after(() => {
      target[name] = original;
    });
    return replacement;
  }
  const values = {
    NODE_ENV: "test",
    BASE: "http://127.0.0.1:3001",
    DATABASE_URL: "postgresql://127.0.0.1:1/lectum_referral_test",
    STRIPE_ENV: "test",
    STRIPE_ACCOUNT_ID: "acct_referralUnit",
    STRIPE_SECRET_KEY: "sk_test_unit",
    STRIPE_PUBLISHABLE_KEY: "pk_test_unit",
    BILLING_REFERRALS_ENABLED: "true",
    BILLING_REFERRAL_CHECKOUT_ENABLED: "true",
  };
  const saved = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(saved))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  });
  const gateway = getStripeGateway();
  const scope = { mode: "test", accountId: values.STRIPE_ACCOUNT_ID };
  const operation = {
    id: "operation",
    psychologist_id: "recipient",
    subscription_id: "local",
    provider_setup_intent_id: "seti_unit",
  };
  const recipient = { id: "recipient", cpf: null as string | null, crp: null as string | null };
  const setup = {
    ...scope,
    status: "succeeded",
    attemptId: operation.id,
    localSubscriptionId: "local",
    subscriptionId: null,
    setupIntentId: "seti_unit",
    customerId: "cus_unit",
    paymentMethodId: "pm_unit",
  };
  const card = { paymentMethodId: "pm_unit" };
  const acceptedAt = new Date();
  const selection = {
    code: "ANA1ABC",
    terms_version: REFERRAL_TERMS_VERSION,
    accepted_at: acceptedAt,
  };
  t.mock.method(gateway, "verifyIdentity", async () => {});
  stub(prisma.billing_operation, "findFirst", async () => operation);
  stub(prisma.professional_referral_checkout, "findUnique", async () => selection);
  stub(prisma.professional_referral_code, "findUnique", async () => ({
    id: "code",
    owner_id: "owner",
  }));
  stub(prisma.professional_referral_registration, "findUnique", async () => null);
  stub(prisma.psychologist_profile, "findFirst", async ({ where }: { where: { id: string } }) =>
    where.id === "owner" ? { id: "owner", user_id: "owner-user" } : recipient,
  );
  stub(prisma.professional_subscription, "findMany", async () => [{ id: "owner-contract" }]);
  stub(prisma.professional_subscription, "findFirst", async () => ({
    id: "owner-contract",
    updatedAt: acceptedAt,
  }));
  t.mock.method(FinancialLedgerRepository.prototype, "target", async () => ({
    userId: "owner-user",
    provider: { subscriptionId: "sub_owner", customerId: "cus_owner", priceId: "price_owner" },
  }));
  t.mock.method(gateway, "getStripeSubscription", async () => ({
    latestInvoicePaid: true,
    latestInvoicePaymentVerified: true,
    latestInvoiceAmountPaid: 2990,
    latestInvoiceRefundedCents: 0,
    latestInvoiceDisputed: false,
    latestInvoicePaidAt: acceptedAt,
    latestInvoicePaymentPaidAt: acceptedAt,
    latestInvoicePeriodStart: acceptedAt,
    latestInvoicePeriodEnd: new Date(Date.now() + 86400000),
  }));
  t.mock.method(gateway, "retrieveSetup", async () => setup);
  const credit = t.mock.method(gateway, "readCheckoutSetupCredit", async () => card);
  const pinned = stub(
    prisma.billing_operation,
    "updateMany",
    async (_args: Prisma.billing_operationUpdateManyArgs) => ({ count: 1 }),
  );
  const registered = { id: "registration", state: "pending_validation" };
  const admit = t.mock.method(
    ReferralRegistrationRepository.prototype,
    "registerAfterCardSetup",
    async (_args: Parameters<ReferralRegistrationRepository["registerAfterCardSetup"]>[0]) =>
      registered,
  );
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected network request");
  });
  const input = { userId: "recipient-user", operationId: operation.id, leaseToken: "lease" };

  for (const identity of [
    { cpf: null, crp: null },
    { cpf: "11144477735", crp: null },
    { cpf: null, crp: "21/03324" },
    { cpf: " ", crp: "21/03324" },
  ]) {
    Object.assign(recipient, identity);
    assert.equal(await registerStripeReferralCheckout(input), null);
  }
  assert.equal(credit.mock.callCount(), 4);
  assert.equal(pinned.mock.callCount(), 4);
  assert.equal(admit.mock.callCount(), 0);
  assert.equal(pinned.mock.calls[0].arguments[0].data.provider_payment_method_id, "pm_unit");
  assert.equal(pinned.mock.calls[0].arguments[0].where?.provider_invoice_id, null);

  Object.assign(recipient, { cpf: "11144477735", crp: "21/03324" });
  assert.equal(await registerStripeReferralCheckout(input), registered);
  const admission = admit.mock.calls[0].arguments[0];
  assert.ok(admission);
  assert.equal(admission.code, selection.code);
  assert.equal(admission.acceptedAt, acceptedAt);
  assert.equal(admission.setup, setup);
  assert.equal(admission.card, card);
  admit.mock.mockImplementation(async () => {
    throw new ReferralConflictError();
  });
  await assert.rejects(registerStripeReferralCheckout(input), ReferralConflictError);

  recipient.cpf = null;
  pinned.mock.mockImplementation(async () => ({ count: 0 }));
  await assert.rejects(registerStripeReferralCheckout(input), ReferralConflictError);
  pinned.mock.mockImplementation(async () => ({ count: 1 }));
  setup.status = "requires_confirmation";
  await assert.rejects(registerStripeReferralCheckout(input), ReferralConflictError);
});
