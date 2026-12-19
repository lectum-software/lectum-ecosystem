import type {
  Prisma,
  professional_referral_registration,
} from "@/external/generated/prisma/client";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";
import { validReferralTrial } from "./trial-policy";

export const ongoingReferralTrialWhere = (recipientId: string, now = new Date()) =>
  ({
    recipient_id: recipientId,
    state: { in: ["trial", "cancelled"] },
    trial_started_at: { lte: now },
    trial_ends_at: { gt: now },
  }) satisfies Prisma.professional_referral_registrationWhereInput;

export const canEndReferralTrial = (
  trial: professional_referral_registration | null,
  subscription: {
    id: string;
    psychologist_id: string;
    gateway_subscription_id: string | null;
    gateway_mode: string | null;
    gateway_account_id: string | null;
  },
  now = new Date(),
) =>
  Boolean(
    trial &&
      validReferralTrial(trial) &&
      ["trial", "cancelled"].includes(trial.state) &&
      trial.trial_started_at! <= now &&
      trial.trial_ends_at! > now &&
      trial.subscription_id === subscription.id &&
      trial.recipient_id === subscription.psychologist_id &&
      trial.gateway === "stripe" &&
      trial.mode === subscription.gateway_mode &&
      trial.account_id === subscription.gateway_account_id &&
      subscription.gateway_subscription_id,
  );

export const canEndRemoteReferralTrial = (
  remote: StripeCanonicalSubscription,
  expected: { localSubscriptionId: string; trialEnd: Date },
  now = new Date(),
) =>
  remote.localSubscriptionId === expected.localSubscriptionId &&
  remote.trialEnd?.getTime() === expected.trialEnd.getTime() &&
  expected.trialEnd > now &&
  ["trialing", "canceled"].includes(remote.gatewayStatus) &&
  remote.latestInvoiceAmountPaid === 0;
