import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";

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
  if (!registration) return false;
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
