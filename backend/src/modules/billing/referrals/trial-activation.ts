import type { billing_operation, Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { isBillingAddressReady } from "@/modules/api/private/psychologist/billing/current/repositories/billing-address-ready";
import { getStripeGateway } from "../payment-gateway";
import type { recoverCreditEnrollment } from "../stripe/checkout-enrollment";
import { assertStripePrice } from "../stripe/config-service";
import { STRIPE_REPLAY_WINDOW_MS } from "../stripe/recovery-policy";
import { referralProfessionalApproval } from "./approval-policy";
import { referralIdentityHashes } from "./identity";
import { ReferralConflictError } from "./repository";
import { REFERRAL_DAY_MS, validReferralTrial } from "./trial-policy";

type Claim = billing_operation & { lease_token: string };
type Enrollment = Awaited<ReturnType<typeof recoverCreditEnrollment>>;
const enabled = () =>
  process.env.BILLING_REFERRALS_ENABLED === "true" &&
  process.env.BILLING_REFERRAL_CHECKOUT_ENABLED === "true" &&
  process.env.BILLING_STRIPE_COLLECTION_ENABLED === "true";

async function lockedApproval(tx: Prisma.TransactionClient, claim: Claim) {
  await tx.$queryRaw`SELECT id FROM psychologist_profiles WHERE id = ${claim.psychologist_id} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM billing_operations WHERE id = ${claim.id} FOR UPDATE`;
  const operation = await tx.billing_operation.findFirst({
    where: {
      id: claim.id,
      user_id: claim.user_id,
      kind: "checkout",
      intent: "subscription",
      gateway: claim.gateway,
      mode: claim.mode,
      account_id: claim.account_id,
      lease_token: claim.lease_token,
      lease_until: { gt: new Date() },
      provider_payment_method_id: { not: null },
      provider_intent_id: null,
      provider_invoice_id: null,
    },
  });
  if (!operation?.subscription_id) throw new ReferralConflictError();
  const registration = await tx.professional_referral_registration.findUnique({
    where: { subscription_id: operation.subscription_id },
  });
  if (
    !registration ||
    registration.recipient_id !== operation.psychologist_id ||
    registration.gateway !== operation.gateway ||
    registration.mode !== operation.mode ||
    registration.account_id !== operation.account_id
  )
    throw new ReferralConflictError();
  const profile = await tx.psychologist_profile.findFirst({
    where: {
      id: operation.psychologist_id,
      user_id: operation.user_id,
      deleted: false,
      user: {
        active: true,
        deleted: false,
        confirmed: true,
        role: "psicologo",
        account_status: "active",
      },
    },
  });
  if (!profile) throw new ReferralConflictError();
  const hashes = referralIdentityHashes(profile);
  if (
    hashes.cpfHash !== registration.recipient_cpf_hash ||
    hashes.crpHash !== registration.recipient_crp_hash
  )
    throw new ReferralConflictError();
  const checks = await tx.professional_registry_check.findMany({
    where: { psychologist_id: profile.id, deleted: false },
    orderBy: { checked_at: "desc" },
    take: 50,
  });
  const approval = referralProfessionalApproval(profile, checks, new Date());
  const address = await tx.billing_address.findFirst({
    where: { user_id: operation.user_id, deleted: false },
    orderBy: { updatedAt: "desc" },
  });
  return {
    operation,
    registration,
    approval: profile.whatsapp?.trim() && isBillingAddressReady(address) ? approval : null,
  };
}

export async function activateReferralTrial(claim: Claim, enrollment: Enrollment) {
  if (!enabled()) return null;
  const reserved = await prisma.$transaction(async (tx) => {
    const { operation, registration, approval } = await lockedApproval(tx, claim);
    if (["trial", "cancelled", "expired", "qualified"].includes(registration.state))
      return registration;
    if (!approval) return null;
    if (registration.state === "activating") {
      if (!validReferralTrial(registration)) throw new ReferralConflictError();
      return registration;
    }
    if (
      registration.state !== "pending_validation" ||
      operation.provider_subscription_id ||
      registration.trial_started_at
    )
      throw new ReferralConflictError();
    // Provider timestamps have second precision. Persist the period before any remote call;
    // recovery must never grant another thirty days or use a fresh creation key.
    const start = new Date(Math.floor(Date.now() / 1000) * 1000);
    return tx.professional_referral_registration.update({
      where: { id: registration.id },
      data: {
        state: "activating",
        trial_started_at: start,
        trial_ends_at: new Date(start.getTime() + 30 * REFERRAL_DAY_MS),
        qualification_ends_at: new Date(start.getTime() + 90 * REFERRAL_DAY_MS),
        validation_source: approval.source,
        validation_reference: approval.reference,
      },
    });
  });
  if (!reserved) return null;
  if (reserved.state !== "activating") return reserved;
  const gateway = getStripeGateway();
  const input = { ...enrollment.subscriptionInput, startDate: reserved.trial_ends_at };
  let remote = await gateway.findCreditSubscription(input);
  if (!remote) {
    const age = Date.now() - reserved.trial_started_at!.getTime();
    if (!enabled() || age < 0 || age >= STRIPE_REPLAY_WINDOW_MS) throw new ReferralConflictError();
    await assertStripePrice(enrollment.price, gateway.identity);
    remote = await gateway.createCreditSubscription(input);
  }
  const scope = {
    subscriptionId: remote.subscriptionId,
    localSubscriptionId: enrollment.local.id,
    customerId: enrollment.customerId,
  };
  const held = await gateway.ensureCreditCollectionHold(scope);
  if (
    held.trialEnd?.getTime() !== reserved.trial_ends_at?.getTime() ||
    held.gatewayStatus !== "trialing" ||
    held.cancelAtPeriodEnd ||
    held.latestInvoiceAmountPaid !== 0
  )
    throw new ReferralConflictError();
  const card = await gateway.readCheckoutSetupCredit(enrollment.setupInput);
  if (held.defaultPaymentMethodId && held.defaultPaymentMethodId !== card.paymentMethodId)
    throw new ReferralConflictError();
  await gateway.assignCreditSubscriptionCard({ ...scope, paymentMethodId: card.paymentMethodId });
  remote = await gateway.getStripeSubscription(remote.subscriptionId);
  if (
    remote.defaultPaymentMethodId !== card.paymentMethodId ||
    remote.trialEnd?.getTime() !== reserved.trial_ends_at?.getTime() ||
    remote.gatewayStatus !== "trialing" ||
    remote.cancelAtPeriodEnd ||
    remote.latestInvoiceAmountPaid !== 0 ||
    remote.attemptId !== claim.id ||
    remote.localSubscriptionId !== enrollment.local.id ||
    remote.customerId !== enrollment.customerId ||
    remote.accountId !== claim.account_id ||
    remote.mode !== claim.mode ||
    remote.priceId !== enrollment.price.external_price_id ||
    remote.amountCents !== enrollment.price.amount_cents ||
    remote.currency !== enrollment.price.currency ||
    remote.interval !== enrollment.price.interval
  )
    throw new ReferralConflictError();
  return prisma.$transaction(async (tx) => {
    const { operation, registration, approval } = await lockedApproval(tx, claim);
    if (registration.state === "trial") return registration;
    if (
      !approval ||
      registration.state !== "activating" ||
      registration.trial_started_at?.getTime() !== reserved.trial_started_at?.getTime() ||
      registration.validation_source !== approval.source ||
      registration.validation_reference !== approval.reference ||
      (operation.provider_subscription_id &&
        operation.provider_subscription_id !== remote.subscriptionId) ||
      operation.provider_payment_method_id !== card.paymentMethodId ||
      registration.trial_ends_at! <= new Date()
    )
      throw new ReferralConflictError();
    const bound = await tx.professional_subscription.updateMany({
      where: {
        id: operation.subscription_id!,
        psychologist_id: operation.psychologist_id,
        deleted: false,
        gateway: operation.gateway,
        gateway_mode: operation.mode,
        gateway_account_id: operation.account_id,
        collection_policy: "manual_credit_v1",
        status: "inativa",
        OR: [{ gateway_subscription_id: null }, { gateway_subscription_id: remote.subscriptionId }],
      },
      data: {
        gateway_subscription_id: remote.subscriptionId,
        status: "ativa",
        current_period_end: registration.trial_ends_at,
      },
    });
    if (bound.count !== 1) throw new ReferralConflictError();
    await tx.billing_operation.update({
      where: { id: operation.id },
      data: {
        provider_subscription_id: remote.subscriptionId,
        state: "complete",
        completed_at: new Date(),
        last_error_code: "referral_trial_active",
        lease_token: null,
        lease_until: null,
      },
    });
    return tx.professional_referral_registration.update({
      where: { id: registration.id },
      data: { state: "trial" },
    });
  });
}
