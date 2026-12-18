import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import { readStripeReferralMembership } from "./code-service";
import { ReferralRegistrationRepository } from "./registration-repository";
import { ReferralConflictError } from "./repository";

// Internal checkout continuation only. Consent and lease come from the server's
// durable checkout selection, never from arbitrary client timestamps or evidence.
export async function registerStripeReferralCheckout(input: {
  userId: string;
  operationId: string;
  leaseToken: string;
}) {
  const gateway = getStripeGateway();
  await gateway.verifyIdentity();
  const operation = await prisma.billing_operation.findFirst({
    where: {
      id: input.operationId,
      user_id: input.userId,
      gateway: "stripe",
      mode: gateway.identity.mode,
      account_id: gateway.identity.accountId,
      kind: "checkout",
      lease_token: input.leaseToken,
      lease_until: { gt: new Date() },
    },
  });
  const selection = await prisma.professional_referral_checkout.findUnique({
    where: { operation_id: input.operationId },
  });
  if (!operation?.subscription_id || !selection) throw new ReferralConflictError();
  const codeText = selection.code;
  const code = await prisma.professional_referral_code.findUnique({ where: { code: codeText } });
  const registered = await prisma.professional_referral_registration.findUnique({
    where: { subscription_id: operation.subscription_id },
  });
  if (registered) {
    if (
      registered.code_id !== code?.id ||
      registered.recipient_id !== operation.psychologist_id ||
      registered.gateway !== operation.gateway ||
      registered.mode !== operation.mode ||
      registered.account_id !== operation.account_id ||
      registered.terms_version !== selection.terms_version ||
      registered.accepted_at.getTime() !== selection.accepted_at.getTime()
    )
      throw new ReferralConflictError();
    return registered;
  }
  if (
    process.env.BILLING_REFERRALS_ENABLED !== "true" ||
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED !== "true"
  )
    throw new ReferralConflictError();
  const owner = code
    ? await prisma.psychologist_profile.findFirst({ where: { id: code.owner_id, deleted: false } })
    : null;
  if (!owner || !operation?.provider_setup_intent_id || !operation.subscription_id)
    throw new ReferralConflictError();
  const contracts = await prisma.professional_subscription.findMany({
    where: {
      psychologist_id: owner.id,
      gateway: "stripe",
      gateway_mode: gateway.identity.mode,
      gateway_account_id: gateway.identity.accountId,
      status: "ativa",
      deleted: false,
    },
    take: 2,
  });
  if (contracts.length !== 1) throw new ReferralConflictError();
  const membership = await readStripeReferralMembership(owner.user_id, contracts[0].id);
  const observedAt = new Date();
  const setup = await gateway.retrieveSetup(operation.provider_setup_intent_id);
  if (
    setup.status !== "succeeded" ||
    setup.attemptId !== operation.id ||
    setup.localSubscriptionId !== operation.subscription_id ||
    setup.subscriptionId !== null ||
    setup.mode !== gateway.identity.mode ||
    setup.accountId !== gateway.identity.accountId
  )
    throw new ReferralConflictError();
  const card = await gateway.readCheckoutSetupCredit({
    attemptId: operation.id,
    localSubscriptionId: operation.subscription_id,
    customerId: setup.customerId,
    setupIntentId: setup.setupIntentId,
  });
  const pinned = await prisma.billing_operation.updateMany({
    where: {
      id: operation.id,
      lease_token: input.leaseToken,
      lease_until: { gt: new Date() },
      provider_subscription_id: null,
      provider_intent_id: null,
      provider_invoice_id: null,
      OR: [
        { provider_payment_method_id: null },
        { provider_payment_method_id: card.paymentMethodId },
      ],
    },
    data: { provider_payment_method_id: card.paymentMethodId },
  });
  if (pinned.count !== 1) throw new ReferralConflictError();
  const recipient = await prisma.psychologist_profile.findFirst({
    where: {
      id: operation.psychologist_id,
      user_id: input.userId,
      deleted: false,
      user: { active: true, deleted: false, confirmed: true, account_status: "active" },
    },
    select: { id: true, cpf: true, crp: true },
  });
  if (!recipient || recipient.id === owner.id) throw new ReferralConflictError();
  // The confirmed card and immutable selection survive onboarding. Identity
  // admission and trial creation resume only after both documents are supplied.
  if (!recipient.cpf?.trim() || !recipient.crp?.trim()) return null;
  return new ReferralRegistrationRepository(prisma).registerAfterCardSetup({
    ...input,
    code: codeText,
    termsVersion: selection.terms_version,
    acceptedAt: selection.accepted_at,
    setup,
    card,
    observedAt,
    referrerSubscriptionId: membership.subscriptionId,
    referrerRevision: membership.expectedRevision,
    referrerEvidence: membership.evidence,
  });
}
