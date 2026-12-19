import type {
  billing_operation,
  professional_referral_registration,
  professional_subscription,
} from "@/external/generated/prisma/client";

type Operation = billing_operation & { referral_selection: object | null };

export const isUnstartedReferralOperation = (operation: Operation, now = new Date()) =>
  operation.gateway === "stripe" &&
  operation.kind === "checkout" &&
  operation.intent === "subscription" &&
  Boolean(operation.referral_selection && operation.subscription_id) &&
  ((operation.state === "processing" &&
    operation.last_error_code === "referral_pending_validation") ||
    (["reserved", "creating", "requires_confirmation", "processing"].includes(operation.state) &&
      !operation.last_error_code) ||
    (operation.state === "review_required" &&
      operation.last_error_code === "checkout_resume_unresolved")) &&
  !operation.provider_subscription_id &&
  !operation.provider_intent_id &&
  !operation.provider_invoice_id &&
  (!operation.lease_until || operation.lease_until <= now);

/** Activation persists its marker before any remote subscription creation. */
export const canCloseUnstartedReferral = (
  operation: Operation,
  local: professional_subscription | null,
  registration: professional_referral_registration | null,
  now = new Date(),
) =>
  isUnstartedReferralOperation(operation, now) &&
  Boolean(
    local &&
      local.id === operation.subscription_id &&
      local.psychologist_id === operation.psychologist_id &&
      !local.deleted &&
      local.gateway === "stripe" &&
      local.gateway_mode === operation.mode &&
      local.gateway_account_id === operation.account_id &&
      local.collection_policy === "manual_credit_v1" &&
      local.status === "inativa" &&
      !local.gateway_subscription_id &&
      !local.current_period_end,
  ) &&
  (!registration ||
    (registration.subscription_id === operation.subscription_id &&
      registration.recipient_id === operation.psychologist_id &&
      registration.state === "pending_validation" &&
      !registration.trial_started_at &&
      !registration.trial_ends_at &&
      registration.gateway === operation.gateway &&
      registration.mode === operation.mode &&
      registration.account_id === operation.account_id));
