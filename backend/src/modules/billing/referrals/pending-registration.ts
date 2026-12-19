import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { REFERRAL_TERMS_VERSION } from "./trial-policy";

/** A durable, owned referral permits completing registration, never paid access. */
export async function pendingReferralRegistration(
  userId: string,
  profileId: string,
  db: Prisma.TransactionClient = prisma,
) {
  const mode = process.env.STRIPE_ENV;
  const accountId = process.env.STRIPE_ACCOUNT_ID;
  if (!["test", "live"].includes(mode ?? "") || !accountId) return false;
  const registration = await db.professional_referral_registration.findFirst({
    where: {
      recipient_id: profileId,
      gateway: "stripe",
      mode,
      account_id: accountId,
      state: { in: ["pending_validation", "activating"] },
    },
  });
  if (!registration) {
    const confirmed = await db.billing_operation.findFirst({
      where: {
        user_id: userId,
        psychologist_id: profileId,
        subscription_id: { not: null },
        gateway: "stripe",
        mode,
        account_id: accountId,
        kind: "checkout",
        intent: "subscription",
        // Resume failures do not erase the confirmed card or the unfinished registration.
        OR: [
          { state: "processing", last_error_code: "referral_pending_validation" },
          { state: "review_required", last_error_code: "checkout_resume_unresolved" },
        ],
        provider_setup_intent_id: { not: null },
        provider_payment_method_id: { not: null },
        provider_subscription_id: null,
        provider_intent_id: null,
        provider_invoice_id: null,
        referral_selection: { is: { terms_version: REFERRAL_TERMS_VERSION } },
      },
      select: { subscription_id: true },
    });
    if (!confirmed?.subscription_id) return false;
    // Do not reopen an already rejected, expired or completed registration.
    const existing = await db.professional_referral_registration.findUnique({
      where: { subscription_id: confirmed.subscription_id },
      select: { id: true },
    });
    if (existing) return false;
    return Boolean(
      await db.professional_subscription.findFirst({
        where: {
          id: confirmed.subscription_id,
          psychologist_id: profileId,
          deleted: false,
          gateway: "stripe",
          gateway_mode: mode,
          gateway_account_id: accountId,
          gateway_subscription_id: null,
          status: "inativa",
        },
        select: { id: true },
      }),
    );
  }
  const operation = await db.billing_operation.findFirst({
    where: {
      user_id: userId,
      psychologist_id: profileId,
      subscription_id: registration.subscription_id,
      gateway: registration.gateway,
      mode: registration.mode,
      account_id: registration.account_id,
      kind: "checkout",
      intent: "subscription",
      state: { in: ["processing", "review_required"] },
      provider_payment_method_id: { not: null },
      provider_intent_id: null,
      provider_invoice_id: null,
      referral_selection: { is: { terms_version: registration.terms_version } },
    },
    select: { id: true },
  });
  return Boolean(operation);
}
