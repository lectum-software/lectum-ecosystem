import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PrismaClient, professional_subscription } from "@/external/generated/prisma/client";
import type { ReferralCodeRepository } from "./code-repository";
import { hasReferralCollectionHold } from "./collection-guard";
import { pendingReferralRegistration } from "./pending-registration";
import { ReferralConflictError } from "./repository";
export async function verifyRegistrationCases(context: {
  db: PrismaClient;
  users: string[];
  profiles: string[];
  prefix: string;
  scope: { gateway: string; mode: string; account_id: string };
  day: number;
  plan: { id: string };
  price: { id: string };
  owner: professional_subscription;
  existingOwner: professional_subscription;
  code: { code: string };
  codeInput: Parameters<ReferralCodeRepository["issue"]>[0];
}) {
  const {
    db,
    users,
    profiles,
    prefix,
    scope,
    day,
    plan,
    price,
    owner,
    existingOwner,
    code,
    codeInput,
  } = context;
  const { ReferralRegistrationRepository } = await import("./registration-repository");
  const { REFERRAL_TERMS_VERSION } = await import("./trial-policy");
  const registrations = new ReferralRegistrationRepository(db);
  const savedIdentityKey = process.env.BILLING_REFERRAL_IDENTITY_KEY;
  const savedReferralsFlag = process.env.BILLING_REFERRALS_ENABLED;
  const savedCheckoutFlag = process.env.BILLING_REFERRAL_CHECKOUT_ENABLED;
  const savedMode = process.env.STRIPE_ENV;
  const savedAccount = process.env.STRIPE_ACCOUNT_ID;
  try {
    process.env.BILLING_REFERRAL_IDENTITY_KEY = "a1".repeat(32);
    process.env.BILLING_REFERRALS_ENABLED = "true";
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED = "true";
    await db.user.update({ where: { id: users[0] }, data: { confirmed: true } });
    await db.psychologist_profile.update({
      where: { id: profiles[0] },
      data: { cpf: "52998224725", crp: "07/029112" },
    });
    const newUser = await db.user.create({
      data: {
        name: prefix,
        email: `${prefix}-checkout@example.invalid`,
        role: "psicologo",
        confirmed: true,
        active: true,
      },
    });
    users.push(newUser.id);
    const newProfile = await db.psychologist_profile.create({
      data: { user_id: newUser.id, cpf: "11144477735", crp: "21/03324" },
    });
    profiles.push(newProfile.id);
    const newCustomer = await db.billing_customer.create({
      data: {
        ...scope,
        user_id: newUser.id,
        external_customer_id: `cus_checkout_${prefix}`,
        state: "ready",
      },
    });
    const newContract = await db.professional_subscription.create({
      data: {
        psychologist_id: newProfile.id,
        plan_id: plan.id,
        source: "stripe",
        gateway: "stripe",
        gateway_mode: scope.mode,
        gateway_account_id: scope.account_id,
        status: "inativa",
        price_version_id: price.id,
        collection_policy: "manual_credit_v1",
        contracted_amount_cents: 2990,
        contracted_currency: "BRL",
        contracted_interval: "month",
        contracted_interval_count: 1,
      },
    });
    const leaseToken = randomUUID();
    const checkout = await db.billing_operation.create({
      data: {
        ...scope,
        user_id: newUser.id,
        psychologist_id: newProfile.id,
        subscription_id: newContract.id,
        customer_id: newCustomer.id,
        price_version_id: price.id,
        kind: "checkout",
        intent: "subscription",
        request_key: randomUUID(),
        state: "requires_confirmation",
        lease_token: leaseToken,
        lease_until: new Date(Date.now() + 120_000),
        provider_setup_intent_id: `seti_${prefix}`,
        provider_payment_method_id: `pm_checkout_${prefix}`,
      },
    });
    const { selectCheckoutReferral } = await import("./checkout-selection");
    const selection = {
      code: code.code.toLowerCase(),
      terms_version: REFERRAL_TERMS_VERSION,
      accepted: true as const,
    };
    const select = (value: typeof selection | null | undefined) =>
      db.$transaction((tx) => selectCheckoutReferral(tx, checkout, value));
    await assert.rejects(select(selection)); // An active confirmation lease cannot be edited.
    await db.billing_operation.update({
      where: { id: checkout.id },
      data: {
        lease_token: null,
        lease_until: null,
        provider_payment_method_id: null,
      },
    });
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED = "false";
    await assert.rejects(select(selection));
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED = "true";
    await select(selection);
    const consent = await db.professional_referral_checkout.findUniqueOrThrow({
      where: { operation_id: checkout.id },
    });
    assert.equal(consent.code, code.code);
    assert.ok(consent.accepted_at >= checkout.created_at);
    await select(undefined); // Older clients cannot erase an existing selection.
    await select(selection);
    assert.deepEqual(
      await db.professional_referral_checkout.findUnique({
        where: { operation_id: checkout.id },
      }),
      consent,
    );
    await select(null);
    assert.equal(
      await db.professional_referral_checkout.count({ where: { operation_id: checkout.id } }),
      0,
    );
    await select(selection);
    await db.billing_operation.update({
      where: { id: checkout.id },
      data: {
        lease_token: leaseToken,
        lease_until: new Date(Date.now() + 120_000),
        provider_payment_method_id: `pm_checkout_${prefix}`,
      },
    });
    await assert.rejects(select(null));
    await select(selection); // Identical consent remains idempotent after pinning.
    process.env.STRIPE_ENV = scope.mode;
    process.env.STRIPE_ACCOUNT_ID = scope.account_id;
    await db.psychologist_profile.update({
      where: { id: newProfile.id },
      data: { cpf: null, crp: null },
    });
    await db.billing_operation.update({
      where: { id: checkout.id },
      data: { state: "processing", last_error_code: "referral_pending_validation" },
    });
    assert.equal(await pendingReferralRegistration(newUser.id, newProfile.id, db), true);
    assert.equal(await pendingReferralRegistration(users[0], newProfile.id, db), false);
    assert.equal(await pendingReferralRegistration(newUser.id, profiles[0], db), false);
    for (const field of ["provider_setup_intent_id", "provider_payment_method_id"] as const) {
      await db.billing_operation.update({ where: { id: checkout.id }, data: { [field]: null } });
      assert.equal(await pendingReferralRegistration(newUser.id, newProfile.id, db), false);
      await db.billing_operation.update({
        where: { id: checkout.id },
        data: { [field]: checkout[field] },
      });
    }
    process.env.STRIPE_ACCOUNT_ID = "acct_other";
    assert.equal(await pendingReferralRegistration(newUser.id, newProfile.id, db), false);
    process.env.STRIPE_ACCOUNT_ID = scope.account_id;
    assert.equal(
      await db.professional_referral_registration.count({ where: { recipient_id: newProfile.id } }),
      0,
    );
    assert.equal(
      (await db.professional_subscription.findUniqueOrThrow({ where: { id: newContract.id } }))
        .status,
      "inativa",
    );
    await db.psychologist_profile.update({
      where: { id: newProfile.id },
      data: { cpf: "11144477735", crp: "21/03324" },
    });
    // Canonical gateway evidence is an explicit fixture here, not a live Stripe checkout.
    const registrationInput = {
      userId: newUser.id,
      operationId: checkout.id,
      leaseToken,
      code: code.code.toLowerCase(),
      termsVersion: REFERRAL_TERMS_VERSION,
      acceptedAt: new Date(),
      observedAt: new Date(),
      referrerSubscriptionId: owner.id,
      referrerRevision: existingOwner.updatedAt,
      referrerEvidence: { ...codeInput.evidence, observedAt: new Date() },
      setup: {
        mode: "test" as const,
        accountId: scope.account_id,
        setupIntentId: `seti_${prefix}`,
        customerId: newCustomer.external_customer_id!,
        attemptId: checkout.id,
        localSubscriptionId: newContract.id,
        subscriptionId: null,
        status: "succeeded",
        paymentMethodId: `pm_checkout_${prefix}`,
      },
      card: {
        paymentMethodId: `pm_checkout_${prefix}`,
        brand: "visa",
        last4: "4242",
        expMonth: 12,
        expYear: 2030,
      },
    };
    for (const invalid of [
      { termsVersion: "unaccepted" },
      { leaseToken: "wrong" },
      { acceptedAt: new Date(Date.now() + day) },
      { observedAt: new Date(Date.now() - 60_000) },
      { setup: { ...registrationInput.setup, status: "requires_action" } },
      { setup: { ...registrationInput.setup, accountId: "acct_wrong" } },
      { card: { ...registrationInput.card, paymentMethodId: "pm_wrong" } },
    ])
      await assert.rejects(
        registrations.registerAfterCardSetup({ ...registrationInput, ...invalid }),
        ReferralConflictError,
      );
    assert.equal(
      await db.professional_referral_registration.count({
        where: { recipient_id: newProfile.id },
      }),
      0,
    );
    await db.psychologist_profile.update({
      where: { id: newProfile.id },
      data: { cpf: "529.982.247-25" },
    });
    await assert.rejects(
      registrations.registerAfterCardSetup(registrationInput),
      ReferralConflictError,
    );
    await db.psychologist_profile.update({
      where: { id: newProfile.id },
      data: { cpf: "11144477735" },
    });
    await db.psychologist_profile.update({
      where: { id: profiles[1] },
      data: { cpf: "111.444.777-35", deleted: true },
    });
    await assert.rejects(
      registrations.registerAfterCardSetup(registrationInput),
      ReferralConflictError,
    );
    await db.psychologist_profile.update({
      where: { id: profiles[1] },
      data: { cpf: null, deleted: false },
    });
    await db.professional_subscription.update({
      where: { id: newContract.id },
      data: { gateway_subscription_id: "sub_already_created" },
    });
    await assert.rejects(
      registrations.registerAfterCardSetup(registrationInput),
      ReferralConflictError,
    );
    await db.professional_subscription.update({
      where: { id: newContract.id },
      data: { gateway_subscription_id: null },
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, () => registrations.registerAfterCardSetup(registrationInput)),
    );
    assert.equal(new Set(results.map((row) => row.id)).size, 1);
    const registered = results[0];
    assert.equal(registered.state, "pending_validation");
    assert.equal(registered.trial_started_at, null);
    assert.equal(registered.trial_ends_at, null);
    assert.notEqual(registered.recipient_cpf_hash, newProfile.cpf);
    assert.equal(
      await hasReferralCollectionHold(db, {
        ...scope,
        subscription_id: newContract.id,
        invoice_id: "in_not_created",
      }),
      true,
    );
    assert.equal(
      await db.billing_operation.count({
        where: { subscription_id: newContract.id, kind: "collection" },
      }),
      0,
    );
    assert.equal(
      await db.notification_delivery.count({
        where: { user_id: users[0], trigger_key: "professional_referral" },
      }),
      1,
    );
    assert.equal(
      await db.notification.count({
        where: { user_id: users[0], message_key: "professional_referral" },
      }),
      1,
    );
    process.env.BILLING_REFERRALS_ENABLED = "false";
    assert.equal((await registrations.registerAfterCardSetup(registrationInput)).id, registered.id);
    await db.professional_referral_registration.delete({ where: { id: registered.id } });
    await assert.rejects(
      registrations.registerAfterCardSetup(registrationInput),
      ReferralConflictError,
    );
    await db.notification_delivery.deleteMany({
      where: { user_id: users[0], trigger_key: "professional_referral" },
    });
    await db.notification.deleteMany({
      where: { user_id: users[0], message_key: "professional_referral" },
    });
  } finally {
    if (savedIdentityKey === undefined) delete process.env.BILLING_REFERRAL_IDENTITY_KEY;
    else process.env.BILLING_REFERRAL_IDENTITY_KEY = savedIdentityKey;
    if (savedReferralsFlag === undefined) delete process.env.BILLING_REFERRALS_ENABLED;
    else process.env.BILLING_REFERRALS_ENABLED = savedReferralsFlag;
    if (savedCheckoutFlag === undefined) delete process.env.BILLING_REFERRAL_CHECKOUT_ENABLED;
    else process.env.BILLING_REFERRAL_CHECKOUT_ENABLED = savedCheckoutFlag;
    if (savedMode === undefined) delete process.env.STRIPE_ENV;
    else process.env.STRIPE_ENV = savedMode;
    if (savedAccount === undefined) delete process.env.STRIPE_ACCOUNT_ID;
    else process.env.STRIPE_ACCOUNT_ID = savedAccount;
  }
}
