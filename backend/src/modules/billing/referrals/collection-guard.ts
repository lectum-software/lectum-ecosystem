import type { Prisma } from "@/external/generated/prisma/client";
import { referralBlocksCollection } from "./trial-policy";

export async function hasReferralCollectionHold(
  tx: Prisma.TransactionClient,
  scope: {
    gateway: string;
    mode: string;
    account_id: string;
    invoice_id: string;
    subscription_id: string;
  },
) {
  const registration = await tx.professional_referral_registration.findUnique({
    where: { subscription_id: scope.subscription_id },
  });
  if (
    registration &&
    (registration.gateway !== scope.gateway ||
      registration.mode !== scope.mode ||
      registration.account_id !== scope.account_id ||
      referralBlocksCollection(registration))
  )
    return true;
  const { subscription_id: _subscriptionId, ...invoiceScope } = scope;
  return hasReferralCoverage(tx, invoiceScope);
}

// Caller must hold the subscription row lock until the collection is reserved.
export async function hasReferralCoverage(
  tx: Prisma.TransactionClient,
  scope: { gateway: string; mode: string; account_id: string; invoice_id: string },
) {
  return (await tx.professional_referral_application.count({ where: scope })) > 0;
}
