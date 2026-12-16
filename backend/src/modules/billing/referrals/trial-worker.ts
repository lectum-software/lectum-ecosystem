import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import { confirmStripeCheckout } from "../stripe/checkout-service";

// Resume only durable referral checkouts. Never submit a normal collection confirmation.
export async function processReferralTrials() {
  if (
    process.env.BILLING_REFERRALS_ENABLED !== "true" ||
    process.env.BILLING_REFERRAL_CHECKOUT_ENABLED !== "true" ||
    process.env.BILLING_STRIPE_COLLECTION_ENABLED !== "true"
  )
    return;
  const gateway = getStripeGateway();
  await gateway.verifyIdentity();
  const now = new Date();
  const operations = await prisma.billing_operation.findMany({
    where: {
      gateway: "stripe",
      mode: gateway.identity.mode,
      account_id: gateway.identity.accountId,
      kind: "checkout",
      intent: "subscription",
      state: { in: ["processing", "review_required"] },
      provider_payment_method_id: { not: null },
      provider_intent_id: null,
      provider_invoice_id: null,
      referral_selection: { isNot: null },
      next_attempt_at: { lte: now },
      OR: [{ lease_until: null }, { lease_until: { lte: now } }],
    },
    orderBy: { next_attempt_at: "asc" },
    take: 10,
  });
  for (const operation of operations) {
    try {
      await confirmStripeCheckout(operation.user_id, operation.id, { allowPayment: false });
    } catch {
      console.warn("[BILLING_REFERRAL] Ativacao aguardando verificacao.");
    } finally {
      // Fair rotation includes incomplete registrations, without starving later approvals.
      await prisma.billing_operation.updateMany({
        where: {
          id: operation.id,
          lease_token: null,
          state: { in: ["processing", "review_required"] },
        },
        data: { next_attempt_at: new Date(Date.now() + 60_000) },
      });
    }
  }
}
