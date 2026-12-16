import type { billing_operation, Prisma } from "@/external/generated/prisma/client";
import { StripeBillingError } from "../stripe/policy";
import { referralCodePattern } from "./code-format";
import { REFERRAL_TERMS_VERSION } from "./trial-policy";

export type ReferralCheckoutSelection = {
  code: string;
  terms_version: string;
  accepted: true;
};

export function normalizeReferralSelection(input: ReferralCheckoutSelection) {
  const code = input.code.trim().toUpperCase();
  if (
    !referralCodePattern.test(code) ||
    input.terms_version !== REFERRAL_TERMS_VERSION ||
    input.accepted !== true
  )
    throw new StripeBillingError("billing_referral_unavailable", 409);
  return { code, terms_version: input.terms_version };
}

// Called only inside checkout's profile lock. The operation lock serializes
// consent edits against claiming and confirming the card on another request.
export async function selectCheckoutReferral(
  tx: Prisma.TransactionClient,
  operation: billing_operation,
  input: ReferralCheckoutSelection | null | undefined,
) {
  if (input === undefined) return;
  await tx.$queryRaw`SELECT id FROM billing_operations WHERE id = ${operation.id} FOR UPDATE`;
  const current = await tx.billing_operation.findUniqueOrThrow({ where: { id: operation.id } });
  const existing = await tx.professional_referral_checkout.findUnique({
    where: { operation_id: operation.id },
  });
  const selected = input === null ? null : normalizeReferralSelection(input);
  if (selected) {
    const registered = await tx.professional_referral_registration.findUnique({
      where: { recipient_id: current.psychologist_id },
    });
    // Returning customers use normal paid checkout, never a second trial selection.
    if (registered && registered.subscription_id !== current.subscription_id)
      throw new StripeBillingError("billing_referral_unavailable", 409);
  }
  if (
    (!selected && !existing) ||
    (selected?.code === existing?.code && selected?.terms_version === existing?.terms_version)
  )
    return;
  if (
    process.env.BILLING_REFERRALS_ENABLED !== "true" ||
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED !== "true" ||
    current.kind !== "checkout" ||
    current.intent !== "subscription" ||
    !["reserved", "requires_confirmation", "processing"].includes(current.state) ||
    (current.lease_until && current.lease_until > new Date()) ||
    current.provider_payment_method_id ||
    current.provider_subscription_id ||
    current.provider_intent_id ||
    current.provider_invoice_id ||
    (current.subscription_id &&
      (await tx.professional_referral_registration.findUnique({
        where: { subscription_id: current.subscription_id },
      })))
  )
    throw new StripeBillingError("billing_referral_unavailable", 409);
  if (!selected) {
    await tx.professional_referral_checkout.delete({ where: { operation_id: current.id } });
    return;
  }
  const code = await tx.professional_referral_code.findUnique({ where: { code: selected.code } });
  if (!code || code.owner_id === current.psychologist_id)
    throw new StripeBillingError("billing_referral_unavailable", 409);
  await tx.professional_referral_checkout.upsert({
    where: { operation_id: current.id },
    create: { operation_id: current.id, ...selected, accepted_at: new Date() },
    update: { ...selected, accepted_at: new Date() },
  });
}
