import type { professional_referral_registration } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";
import {
  FinancialLedgerRepository,
  type FinancialTarget,
} from "../stripe/financial-ledger/repository";
import { referralReminderDue } from "./trial-policy";

export function referralReminderMatches(
  registration: professional_referral_registration,
  target: FinancialTarget,
  remote: StripeCanonicalSubscription,
  now: Date,
) {
  return (
    referralReminderDue(registration, !remote.cancelAtPeriodEnd, now) &&
    registration.gateway === "stripe" &&
    registration.mode === remote.mode &&
    registration.account_id === remote.accountId &&
    registration.subscription_id === target.subscriptionId &&
    registration.recipient_id === target.psychologistId &&
    remote.subscriptionId === target.provider.subscriptionId &&
    remote.localSubscriptionId === target.subscriptionId &&
    remote.customerId === target.provider.customerId &&
    remote.priceId === target.provider.priceId &&
    remote.amountCents === target.provider.amountCents &&
    Number.isSafeInteger(remote.amountCents) &&
    remote.amountCents > 0 &&
    remote.currency === "BRL" &&
    remote.interval === "month" &&
    remote.gatewayStatus === "trialing" &&
    remote.trialEnd?.getTime() === registration.trial_ends_at?.getTime() &&
    Boolean(remote.defaultPaymentMethodId) &&
    remote.latestInvoiceAmountPaid === 0
  );
}

/** Read-only canonical check, repeated immediately before an email is claimed. */
export async function readReferralReminder(sourceId: string, now = new Date()) {
  const gateway = getStripeGateway();
  const registration = await prisma.professional_referral_registration.findFirst({
    where: {
      id: sourceId,
      gateway: "stripe",
      mode: gateway.identity.mode,
      account_id: gateway.identity.accountId,
      state: "trial",
    },
  });
  if (!registration || !referralReminderDue(registration, true, now)) return null;
  const local = await prisma.professional_subscription.findFirst({
    where: {
      id: registration.subscription_id,
      psychologist_id: registration.recipient_id,
      deleted: false,
      status: "ativa",
      collection_policy: "manual_credit_v1",
      psychologist: {
        deleted: false,
        user: { active: true, deleted: false, confirmed: true, account_status: "active" },
      },
    },
  });
  if (!local) return null;
  await gateway.verifyIdentity();
  const target = await new FinancialLedgerRepository().target(local.id, gateway.identity);
  const remote = await gateway.getStripeSubscription(target.provider.subscriptionId);
  if (!referralReminderMatches(registration, target, remote, now)) return null;
  // Cancellation may have been requested while the provider read was in flight.
  const unchanged = await prisma.professional_subscription.count({
    where: {
      id: local.id,
      updatedAt: local.updatedAt,
      deleted: false,
      status: "ativa",
      collection_policy: "manual_credit_v1",
    },
  });
  if (!unchanged) return null;
  return {
    registration,
    userId: target.userId,
    event: {
      kind: "first_charge_reminder" as const,
      chargeAt: registration.trial_ends_at!,
      amountCents: remote.amountCents,
      currency: "BRL" as const,
    },
  };
}
