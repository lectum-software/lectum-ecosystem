import type {
  professional_referral_application,
  professional_subscription,
} from "@/external/generated/prisma/client";
import type { StripeFinancialReceipt } from "../payment-gateway/stripe-financial-types";
import type { StripeCanonicalSubscription, StripeIdentity } from "../payment-gateway/stripe-types";
import { hasPaidCurrentPeriod, validDate } from "../stripe/policy";

export type ReferralContract = Pick<
  professional_subscription,
  | "id"
  | "psychologist_id"
  | "deleted"
  | "source"
  | "status"
  | "gateway"
  | "gateway_mode"
  | "gateway_account_id"
  | "gateway_subscription_id"
  | "contracted_amount_cents"
  | "contracted_currency"
  | "contracted_interval"
  | "contracted_interval_count"
  | "collection_policy"
  | "current_period_end"
>;

export type ReferralMembershipEvidence = {
  identity: StripeIdentity;
  customerId: string;
  priceId: string;
  remote: StripeCanonicalSubscription;
  receipt: StripeFinancialReceipt | null;
  observedAt: Date;
};

// Evidence is read server-side from Stripe, never accepted from a public request.
export const eligibleStripeReferrer = (
  local: ReferralContract,
  evidence: ReferralMembershipEvidence,
  coverage: professional_referral_application | null,
  now = new Date(),
): boolean => {
  const { remote, identity, receipt } = evidence;
  if (
    !validDate(now) ||
    !validDate(evidence.observedAt) ||
    evidence.observedAt > now ||
    now.getTime() - evidence.observedAt.getTime() > 30_000 ||
    local.deleted ||
    local.source !== "stripe" ||
    local.gateway !== "stripe" ||
    local.status !== "ativa" ||
    local.collection_policy === "manual_credit_cancel_requested_v1" ||
    local.gateway_mode !== identity.mode ||
    local.gateway_account_id !== identity.accountId ||
    remote.mode !== identity.mode ||
    remote.accountId !== identity.accountId ||
    remote.subscriptionId !== local.gateway_subscription_id ||
    remote.localSubscriptionId !== local.id ||
    remote.customerId !== evidence.customerId ||
    remote.priceId !== evidence.priceId ||
    !Number.isSafeInteger(local.contracted_amount_cents) ||
    (local.contracted_amount_cents ?? 0) <= 0 ||
    remote.amountCents !== local.contracted_amount_cents ||
    remote.currency !== "BRL" ||
    local.contracted_currency !== "BRL" ||
    remote.interval !== "month" ||
    local.contracted_interval !== "month" ||
    local.contracted_interval_count !== 1 ||
    remote.gatewayStatus !== "active" ||
    remote.cancelAtPeriodEnd ||
    (remote.trialEnd !== null && (!validDate(remote.trialEnd) || remote.trialEnd > now)) ||
    !validDate(local.current_period_end) ||
    local.current_period_end <= now
  )
    return false;

  if (hasPaidCurrentPeriod(remote, now)) return true;

  // A cached ledger row is only a reference; the caller must fetch this receipt again.
  const cashProof =
    receipt &&
    receipt.accountId === identity.accountId &&
    receipt.mode === identity.mode &&
    receipt.localSubscriptionId === local.id &&
    receipt.subscriptionId === remote.subscriptionId &&
    receipt.customerId === evidence.customerId &&
    receipt.priceId === evidence.priceId &&
    receipt.currency === "BRL" &&
    receipt.amountCents === local.contracted_amount_cents &&
    receipt.currentState === "paid" &&
    receipt.refundedCents === 0 &&
    receipt.disputeStatus === "none" &&
    validDate(receipt.paidAt) &&
    receipt.paidAt <= now &&
    validDate(receipt.invoicePaidAt) &&
    receipt.invoicePaidAt <= now &&
    validDate(receipt.periodStart) &&
    receipt.periodStart <= now &&
    validDate(receipt.periodEnd) &&
    receipt.periodEnd > receipt.periodStart;
  if (!cashProof) return false;
  if (receipt.periodEnd > now) return true;

  // Existing paying members remain eligible during a proven referral-covered cycle.
  return Boolean(
    coverage &&
      coverage.owner_id === local.psychologist_id &&
      coverage.subscription_id === local.id &&
      coverage.gateway === "stripe" &&
      coverage.mode === identity.mode &&
      coverage.account_id === identity.accountId &&
      coverage.state === "applied" &&
      coverage.charged_cents === 0 &&
      validDate(coverage.applied_at) &&
      coverage.applied_at <= now &&
      validDate(coverage.period_start) &&
      coverage.period_start <= now &&
      validDate(coverage.period_end) &&
      coverage.period_end > now &&
      coverage.invoice_id &&
      coverage.invoice_id === remote.latestInvoiceId &&
      remote.latestInvoiceAmountPaid === 0 &&
      !remote.latestInvoiceDisputed &&
      remote.latestInvoiceRefundedCents === 0,
  );
};
