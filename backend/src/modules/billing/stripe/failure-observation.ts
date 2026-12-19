import { StripeGatewayError, stripeFailureObservation } from "../payment-gateway/stripe-error";
import { ReferralConflictError } from "../referrals/repository";
import { StripeBillingError } from "./policy";

const gatewayKinds = new Set([
  "configuration_invalid",
  "account_mismatch",
  "account_not_ready",
  "resource_invalid",
  "resource_mismatch",
  "contract_invalid",
  "operation_unsupported",
  "payment_not_eligible",
  "card_credit_required",
  "setup_not_completed",
  "signature_invalid",
  "provider_unavailable",
]);
const billingCodes = new Set([
  "billing_collection_unavailable",
  "billing_operation_pending",
  "billing_operation_conflict",
  "billing_operation_review_required",
  "billing_checkout_disabled",
  "billing_price_unavailable",
  "billing_customer_unavailable",
]);

/** Closed labels only; no messages, stack, SQL, SDK payload or customer identifiers. */
export function billingFailureObservation(error: unknown) {
  const category =
    error instanceof ReferralConflictError
      ? "referral_conflict"
      : error instanceof StripeBillingError
        ? billingCodes.has(error.code)
          ? error.code
          : "billing_conflict"
        : error instanceof StripeGatewayError && gatewayKinds.has(error.kind)
          ? error.kind
          : "unclassified";
  const checkpoints = new Set([
    "enrollment_contract_missing",
    "enrollment_price_missing",
    "setup_replay_unavailable",
    "setup_scope_mismatch",
    "setup_reference_conflict",
  ]);
  return {
    ...stripeFailureObservation(error),
    failure_category: category,
    ...(error instanceof StripeBillingError && error.checkpoint && checkpoints.has(error.checkpoint)
      ? { checkpoint: error.checkpoint }
      : {}),
  };
}
