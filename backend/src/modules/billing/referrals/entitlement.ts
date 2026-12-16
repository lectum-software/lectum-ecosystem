import type {
  PrismaClient,
  professional_referral_application,
  professional_referral_registration,
  professional_subscription,
} from "@/external/generated/prisma/client";
import type { StripeCanonicalSubscription, StripeIdentity } from "../payment-gateway/stripe-types";
import { validReferralTrial } from "./trial-policy";

export const projectReferralTrialEntitlement = (
  local: Pick<professional_subscription, "id" | "psychologist_id" | "status" | "collection_policy">,
  remote: StripeCanonicalSubscription,
  trial: professional_referral_registration | null,
  now: Date,
) => {
  if (
    !trial ||
    !validReferralTrial(trial) ||
    !Number.isFinite(now.getTime()) ||
    !["trial", "cancelled"].includes(trial.state) ||
    trial.recipient_id !== local.psychologist_id ||
    trial.subscription_id !== local.id ||
    remote.localSubscriptionId !== local.id ||
    trial.gateway !== "stripe" ||
    trial.mode !== remote.mode ||
    trial.account_id !== remote.accountId ||
    trial.trial_started_at! > now ||
    trial.trial_ends_at! <= now ||
    remote.trialEnd?.getTime() !== trial.trial_ends_at!.getTime() ||
    !["trialing", "canceled"].includes(remote.gatewayStatus)
  )
    return null;
  return {
    status:
      trial.state === "cancelled" ||
      local.status === "cancelada" ||
      local.collection_policy === "manual_credit_cancel_requested_v1" ||
      remote.cancelAtPeriodEnd ||
      remote.gatewayStatus === "canceled"
        ? "cancelada"
        : "ativa",
    currentPeriodEnd: trial.trial_ends_at!,
  };
};

export const projectReferralEntitlement = (
  local: Pick<professional_subscription, "id" | "psychologist_id" | "status" | "collection_policy">,
  remote: StripeCanonicalSubscription,
  application: professional_referral_application | null,
  now: Date,
) => {
  if (
    !application ||
    !Number.isFinite(now.getTime()) ||
    application.owner_id !== local.psychologist_id ||
    application.subscription_id !== local.id ||
    remote.localSubscriptionId !== local.id ||
    application.gateway !== "stripe" ||
    application.account_id !== remote.accountId ||
    application.mode !== remote.mode ||
    application.state !== "applied" ||
    application.charged_cents !== 0 ||
    !application.applied_at ||
    !Number.isFinite(application.applied_at.getTime()) ||
    application.applied_at > now ||
    !Number.isFinite(application.period_start.getTime()) ||
    application.period_start > now ||
    !Number.isFinite(application.period_end.getTime()) ||
    application.period_end <= now
  )
    return null;
  return {
    status:
      local.status === "cancelada" ||
      local.collection_policy === "manual_credit_cancel_requested_v1" ||
      remote.cancelAtPeriodEnd ||
      ["canceled", "incomplete_expired"].includes(remote.gatewayStatus)
        ? "cancelada"
        : "ativa",
    currentPeriodEnd: application.period_end,
  };
};

export const readReferralEntitlement = async (
  db: PrismaClient,
  local: professional_subscription,
  remote: StripeCanonicalSubscription,
  identity: StripeIdentity,
  now: Date,
) => {
  if (
    local.gateway !== "stripe" ||
    local.gateway_account_id !== identity.accountId ||
    local.gateway_mode !== identity.mode ||
    remote.accountId !== identity.accountId ||
    remote.mode !== identity.mode ||
    remote.subscriptionId !== local.gateway_subscription_id
  )
    return null;
  const application = await db.professional_referral_application.findFirst({
    where: {
      owner_id: local.psychologist_id,
      subscription_id: local.id,
      gateway: "stripe",
      account_id: identity.accountId,
      mode: identity.mode,
      state: "applied",
      charged_cents: 0,
      applied_at: { lte: now },
      period_start: { lte: now },
      period_end: { gt: now },
      credit: { owner_id: local.psychologist_id },
    },
    orderBy: { period_end: "desc" },
  });
  const coverage = projectReferralEntitlement(local, remote, application, now);
  const registration = await db.professional_referral_registration.findUnique({
    where: { subscription_id: local.id },
  });
  const trial = projectReferralTrialEntitlement(local, remote, registration, now);
  return trial && (!coverage || trial.currentPeriodEnd > coverage.currentPeriodEnd)
    ? trial
    : coverage;
};
