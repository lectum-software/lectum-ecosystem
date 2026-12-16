import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import { FinancialLedgerRepository } from "../stripe/financial-ledger/repository";
import { hasPaidCurrentPeriod } from "../stripe/policy";
import { ReferralCodeRepository } from "./code-repository";
import { ReferralConflictError } from "./repository";

// Canonical evidence stays server-side; never expose it in a public response.
export const readStripeReferralMembership = async (userId: string, subscriptionId: string) => {
  const local = await prisma.professional_subscription.findFirst({
    where: {
      id: subscriptionId,
      deleted: false,
      psychologist: { user_id: userId, deleted: false, user: { active: true, deleted: false } },
    },
  });
  if (!local) throw new ReferralConflictError();
  const gateway = getStripeGateway();
  await gateway.verifyIdentity();
  const target = await new FinancialLedgerRepository().target(local.id, gateway.identity);
  if (target.userId !== userId) throw new ReferralConflictError();
  const observedAt = new Date();
  const remote = await gateway.getStripeSubscription(target.provider.subscriptionId);
  let receipt = null;
  if (!hasPaidCurrentPeriod(remote, observedAt)) {
    // Credits may cover many consecutive months. Find real payment references even
    // when the provider's most recent invoices are all zero; recheck every reference.
    const stored = await prisma.billing_financial_receipt.findMany({
      where: {
        gateway: "stripe",
        mode: gateway.identity.mode,
        account_id: gateway.identity.accountId,
        psychologist_id: target.psychologistId,
        subscription_id: local.id,
        provider_subscription_id: target.provider.subscriptionId,
        price_version_id: target.priceVersionId,
        amount_paid_cents: { gt: 0 },
      },
      select: { invoice_id: true },
      orderBy: { paid_at: "desc" },
      take: 5,
    });
    const recent = await gateway.listFinancialInvoices(target.provider, {
      cutoff: observedAt,
      limit: 5,
    });
    for (const invoiceId of new Set([
      ...recent.invoiceIds,
      ...stored.map((row) => row.invoice_id),
    ])) {
      const result = await gateway.getFinancialInvoice(target.provider, invoiceId, observedAt);
      if (
        result.kind === "receipt" &&
        result.receipt.currentState === "paid" &&
        result.receipt.refundedCents === 0 &&
        result.receipt.disputeStatus === "none"
      ) {
        receipt = result.receipt;
        break;
      }
    }
  }
  return {
    userId,
    subscriptionId: local.id,
    expectedRevision: local.updatedAt,
    evidence: {
      identity: gateway.identity,
      customerId: target.provider.customerId,
      priceId: target.provider.priceId,
      remote,
      receipt,
      observedAt,
    },
  };
};

// Public callers must keep the rollout gate and never supply their own membership evidence.
export const issueStripeReferralCode = async (userId: string, subscriptionId: string) => {
  if (process.env.BILLING_REFERRALS_ENABLED !== "true") throw new ReferralConflictError();
  return new ReferralCodeRepository(prisma).issue(
    await readStripeReferralMembership(userId, subscriptionId),
  );
};
