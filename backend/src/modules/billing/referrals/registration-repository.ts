import type { PrismaClient } from "@/external/generated/prisma/client";
import { normalizeCpf } from "@/utils/cpf";
import type { StripeCardDisplay, StripeSetup } from "../payment-gateway/stripe-types";
import { referralCodePattern } from "./code-format";
import { referralIdentityHashes } from "./identity";
import { eligibleStripeReferrer, type ReferralMembershipEvidence } from "./membership-policy";
import { enqueueReferralNotice } from "./notice-outbox";
import { ReferralConflictError } from "./repository";
import { REFERRAL_TERMS_VERSION } from "./trial-policy";

type RegistrationInput = {
  userId: string;
  operationId: string;
  leaseToken: string;
  code: string;
  termsVersion: string;
  acceptedAt: Date;
  setup: StripeSetup;
  card: StripeCardDisplay;
  observedAt: Date;
  referrerSubscriptionId: string;
  referrerRevision: Date;
  referrerEvidence: ReferralMembershipEvidence;
};

// Internal adapter boundary: setup/card/evidence must come from canonical Stripe reads.
// No public endpoint may accept this object as payment or membership proof.
export class ReferralRegistrationRepository {
  constructor(private readonly db: PrismaClient) {}

  async registerAfterCardSetup(input: RegistrationInput) {
    return this.db.$transaction(async (tx) => {
      let now = new Date();
      const codeText = input.code.trim().toUpperCase();
      if (!referralCodePattern.test(codeText)) throw new ReferralConflictError();
      const code = await tx.professional_referral_code.findUnique({ where: { code: codeText } });
      const operation = await tx.billing_operation.findUnique({ where: { id: input.operationId } });
      if (!code || !operation?.subscription_id || operation.user_id !== input.userId)
        throw new ReferralConflictError();
      // Match checkout's profile-before-operation ordering; identity locks below span accounts.
      const profileIds = [code.owner_id, operation.psychologist_id].sort();
      for (const id of profileIds)
        await tx.$queryRaw`SELECT id FROM psychologist_profiles WHERE id = ${id} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM billing_operations WHERE id = ${operation.id} FOR UPDATE`;
      const profiles = await tx.psychologist_profile.findMany({
        where: {
          id: { in: profileIds },
          deleted: false,
          user: {
            active: true,
            deleted: false,
            confirmed: true,
            account_status: "active",
            role: "psicologo",
          },
        },
      });
      const recipient = profiles.find((row) => row.id === operation.psychologist_id);
      const referrer = profiles.find((row) => row.id === code.owner_id);
      if (
        !recipient ||
        !referrer ||
        recipient.user_id !== input.userId ||
        recipient.id === referrer.id
      )
        throw new ReferralConflictError();
      const hashes = referralIdentityHashes(recipient);
      const referrerHashes = referralIdentityHashes(referrer);
      if (hashes.cpfHash === referrerHashes.cpfHash || hashes.crpHash === referrerHashes.crpHash)
        throw new ReferralConflictError();
      for (const hash of [hashes.cpfHash, hashes.crpHash].sort())
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`referral-identity:${hash}`}, 0))::text`;
      const scope = {
        gateway: "stripe",
        mode: input.setup.mode,
        account_id: input.setup.accountId,
      };
      const existing = await tx.professional_referral_registration.findUnique({
        where: { subscription_id: operation.subscription_id },
      });
      if (existing) {
        if (
          existing.code_id !== code.id ||
          existing.recipient_id !== recipient.id ||
          existing.recipient_cpf_hash !== hashes.cpfHash ||
          existing.recipient_crp_hash !== hashes.crpHash ||
          existing.terms_version !== input.termsVersion ||
          existing.mode !== scope.mode ||
          existing.account_id !== scope.account_id ||
          existing.gateway !== scope.gateway
        )
          throw new ReferralConflictError();
        return existing;
      }
      const current = await tx.billing_operation.findUnique({ where: { id: operation.id } });
      if (
        process.env.BILLING_REFERRALS_ENABLED !== "true" ||
        !current ||
        input.termsVersion !== REFERRAL_TERMS_VERSION ||
        !Number.isFinite(input.acceptedAt.getTime()) ||
        input.acceptedAt > now ||
        input.acceptedAt < operation.created_at ||
        !Number.isFinite(input.observedAt.getTime()) ||
        input.observedAt > now ||
        now.getTime() - input.observedAt.getTime() > 30_000 ||
        current.kind !== "checkout" ||
        current.intent !== "subscription" ||
        !["reserved", "creating", "requires_confirmation", "processing"].includes(current.state) ||
        current.lease_token !== input.leaseToken ||
        !current.lease_until ||
        current.lease_until <= now ||
        current.gateway !== scope.gateway ||
        current.mode !== scope.mode ||
        current.account_id !== scope.account_id ||
        current.provider_subscription_id ||
        current.provider_intent_id ||
        current.provider_invoice_id ||
        current.provider_setup_intent_id !== input.setup.setupIntentId ||
        current.provider_payment_method_id !== input.card.paymentMethodId ||
        input.setup.status !== "succeeded" ||
        input.setup.subscriptionId !== null ||
        input.setup.attemptId !== current.id ||
        input.setup.localSubscriptionId !== current.subscription_id ||
        !input.setup.paymentMethodId ||
        input.setup.paymentMethodId !== input.card.paymentMethodId
      )
        throw new ReferralConflictError();
      for (const id of [input.referrerSubscriptionId, current.subscription_id!].sort())
        await tx.$queryRaw`SELECT id FROM professional_subscriptions WHERE id = ${id} FOR UPDATE`;
      now = new Date();
      if (current.lease_until <= now || now.getTime() - input.observedAt.getTime() > 30_000)
        throw new ReferralConflictError();
      const local = await tx.professional_subscription.findUnique({
        where: { id: current.subscription_id! },
      });
      const ownerContract = await tx.professional_subscription.findUnique({
        where: { id: input.referrerSubscriptionId },
      });
      const ownerCustomer = await tx.billing_customer.findFirst({
        where: {
          ...scope,
          user_id: referrer.user_id,
          state: "ready",
          external_customer_id: input.referrerEvidence.customerId,
        },
      });
      const ownerPrice = ownerContract?.price_version_id
        ? await tx.billing_price_version.findFirst({
            where: {
              ...scope,
              id: ownerContract.price_version_id,
              plan_id: ownerContract.plan_id,
              external_price_id: input.referrerEvidence.priceId,
              amount_cents: ownerContract.contracted_amount_cents ?? -1,
              currency: "BRL",
              interval: "month",
              interval_count: 1,
            },
          })
        : null;
      const customer = current.customer_id
        ? await tx.billing_customer.findFirst({
            where: {
              id: current.customer_id,
              user_id: input.userId,
              ...scope,
              state: "ready",
              external_customer_id: input.setup.customerId,
            },
          })
        : null;
      const coverage = await tx.professional_referral_application.findFirst({
        where: {
          ...scope,
          owner_id: referrer.id,
          subscription_id: input.referrerSubscriptionId,
          state: "applied",
          period_start: { lte: now },
          period_end: { gt: now },
        },
      });
      if (
        !local ||
        !customer ||
        local.deleted ||
        local.psychologist_id !== recipient.id ||
        local.gateway !== scope.gateway ||
        local.gateway_mode !== scope.mode ||
        local.gateway_account_id !== scope.account_id ||
        local.source !== "stripe" ||
        local.status !== "inativa" ||
        local.gateway_subscription_id ||
        local.collection_policy !== "manual_credit_v1" ||
        local.price_version_id !== current.price_version_id ||
        local.contracted_interval !== "month" ||
        local.contracted_interval_count !== 1 ||
        local.contracted_currency !== "BRL" ||
        (local.contracted_amount_cents ?? 0) <= 0 ||
        !ownerContract ||
        !ownerCustomer ||
        !ownerPrice ||
        ownerContract.psychologist_id !== referrer.id ||
        ownerContract.updatedAt.getTime() !== input.referrerRevision.getTime() ||
        input.referrerEvidence.identity.mode !== scope.mode ||
        input.referrerEvidence.identity.accountId !== scope.account_id ||
        !eligibleStripeReferrer(ownerContract, input.referrerEvidence, coverage, now)
      )
        throw new ReferralConflictError();
      const used = await tx.professional_referral_registration.findFirst({
        where: {
          OR: [
            { recipient_id: recipient.id },
            { recipient_cpf_hash: hashes.cpfHash },
            { recipient_crp_hash: hashes.crpHash },
          ],
        },
      });
      // A new account cannot bypass a prior account's subscription history by reusing its CPF.
      // Include deleted profiles; deletion does not reset lifetime eligibility.
      const duplicateProfiles = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM psychologist_profiles
        WHERE id <> ${recipient.id}
          AND regexp_replace(COALESCE(cpf, ''), '[^0-9]', '', 'g') = ${normalizeCpf(recipient.cpf)}
        LIMIT 1`;
      // Until a multi-contract canonical audit exists, any previous paid-provider contract fails closed.
      const priorContract = await tx.professional_subscription.findFirst({
        where: {
          psychologist_id: recipient.id,
          id: { not: local.id },
          source: { in: ["stripe", "mercadopago", "admin_grant"] },
        },
      });
      const cash = await tx.billing_financial_receipt.findFirst({
        where: {
          psychologist_id: recipient.id,
          amount_paid_cents: { gt: 0 },
        },
      });
      const collection = await tx.billing_operation.findFirst({
        where: { subscription_id: local.id, kind: "collection" },
      });
      if (used || duplicateProfiles.length || priorContract || cash || collection)
        throw new ReferralConflictError();
      const registered = await tx.professional_referral_registration.create({
        data: {
          code_id: code.id,
          referrer_id: referrer.id,
          recipient_id: recipient.id,
          recipient_cpf_hash: hashes.cpfHash,
          recipient_crp_hash: hashes.crpHash,
          subscription_id: local.id,
          ...scope,
          terms_version: input.termsVersion,
          accepted_at: input.acceptedAt,
          state: "pending_validation",
        },
      });
      await enqueueReferralNotice(tx, {
        ownerId: referrer.id,
        sourceId: registered.id,
        mode: scope.mode,
        accountId: scope.account_id,
        event: { kind: "registered" },
      });
      return registered;
    });
  }
}
