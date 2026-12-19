import assert from "node:assert/strict";
import test from "node:test";
import type { Prisma } from "@/external/generated/prisma/client";
import { pendingReferralRegistration } from "./pending-registration";
import { REFERRAL_TERMS_VERSION } from "./trial-policy";

test("pre-identity onboarding requires an owned confirmed card and no prior registration", async (t) => {
  const saved = { mode: process.env.STRIPE_ENV, account: process.env.STRIPE_ACCOUNT_ID };
  process.env.STRIPE_ENV = "test";
  process.env.STRIPE_ACCOUNT_ID = "acct_pending";
  t.after(() => {
    if (saved.mode === undefined) delete process.env.STRIPE_ENV;
    else process.env.STRIPE_ENV = saved.mode;
    if (saved.account === undefined) delete process.env.STRIPE_ACCOUNT_ID;
    else process.env.STRIPE_ACCOUNT_ID = saved.account;
  });
  let cardConfirmed = true;
  let existing: { id: string } | null = null;
  let localExists = true;
  const db = {
    professional_referral_registration: {
      findFirst: async () => null,
      findUnique: async () => existing,
    },
    billing_operation: {
      findFirst: async ({ where }: { where: Prisma.billing_operationWhereInput }) => {
        assert.equal(where.user_id, "user");
        assert.equal(where.psychologist_id, "profile");
        assert.equal(where.gateway, "stripe");
        assert.equal(where.mode, "test");
        assert.equal(where.account_id, "acct_pending");
        assert.deepEqual(where.OR, [
          { state: "processing", last_error_code: "referral_pending_validation" },
          { state: "review_required", last_error_code: "checkout_resume_unresolved" },
        ]);
        assert.deepEqual(where.provider_setup_intent_id, { not: null });
        assert.deepEqual(where.provider_payment_method_id, { not: null });
        assert.equal(where.provider_subscription_id, null);
        assert.equal(where.provider_intent_id, null);
        assert.equal(where.provider_invoice_id, null);
        assert.deepEqual(where.referral_selection, {
          is: { terms_version: REFERRAL_TERMS_VERSION },
        });
        return cardConfirmed ? { subscription_id: "local" } : null;
      },
    },
    professional_subscription: {
      findFirst: async ({ where }: { where: Prisma.professional_subscriptionWhereInput }) => {
        assert.equal(where.id, "local");
        assert.equal(where.psychologist_id, "profile");
        assert.equal(where.status, "inativa");
        assert.equal(where.deleted, false);
        assert.equal(where.gateway_subscription_id, null);
        assert.equal(where.gateway_account_id, "acct_pending");
        return localExists ? { id: "local" } : null;
      },
    },
  } as unknown as Prisma.TransactionClient;
  assert.equal(await pendingReferralRegistration("user", "profile", db), true);
  cardConfirmed = false;
  assert.equal(await pendingReferralRegistration("user", "profile", db), false);
  cardConfirmed = true;
  existing = { id: "rejected-or-completed" };
  assert.equal(await pendingReferralRegistration("user", "profile", db), false);
  existing = null;
  localExists = false;
  assert.equal(await pendingReferralRegistration("user", "profile", db), false);
  process.env.STRIPE_ENV = "";
  assert.equal(await pendingReferralRegistration("user", "profile", db), false);
});
