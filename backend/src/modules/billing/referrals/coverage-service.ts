import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import { stripeFailureObservation } from "../payment-gateway/stripe-error";
import type { StripeIdentity } from "../payment-gateway/stripe-types";
import { FinancialLedgerRepository } from "../stripe/financial-ledger/repository";
import { stripeOperationReference } from "../stripe/policy";
import { ReferralConflictError, ReferralRepository } from "./repository";

// Caller selects a local contract and invoice only. Prices, customer and credit
// ownership always come from the persisted contract. Never initiates a payment.
export const coverStripeReferralInvoice = async (subscriptionId: string, invoiceId: string) => {
  const gateway = getStripeGateway();
  const existing = await prisma.professional_referral_application.findFirst({
    where: {
      subscription_id: subscriptionId,
      invoice_id: invoiceId,
      gateway: "stripe",
      mode: gateway.identity.mode,
      account_id: gateway.identity.accountId,
    },
  });
  // Disabling new allocations must not abandon an already-reserved benefit.
  if (!existing && process.env.BILLING_REFERRALS_ENABLED !== "true") return null;
  const target = await new FinancialLedgerRepository().target(subscriptionId, gateway.identity);
  if (!existing) {
    const collection = await prisma.billing_operation.findFirst({
      where: {
        subscription_id: subscriptionId,
        provider_invoice_id: invoiceId,
        gateway: "stripe",
        mode: gateway.identity.mode,
        account_id: gateway.identity.accountId,
        kind: "collection",
      },
    });
    // A credit arriving after a financial attempt belongs to a later cycle.
    if (collection) return null;
    const credit = await prisma.professional_referral_credit.findFirst({
      where: {
        owner_id: target.psychologistId,
        application: { is: null },
        registration: {
          gateway: "stripe",
          mode: gateway.identity.mode,
          account_id: gateway.identity.accountId,
        },
      },
      select: { id: true },
    });
    if (!credit) return null;
  }
  const repository = new ReferralRepository(prisma);
  let application = existing;
  if (!application) {
    const invoice = await gateway.getCreditCollectionInvoice({ ...target.provider, invoiceId });
    if (
      !["draft", "open"].includes(invoice.status) ||
      invoice.amountPaid !== 0 ||
      invoice.amountRemaining !== target.provider.amountCents ||
      invoice.periodStart > new Date() ||
      invoice.periodEnd <= new Date()
    )
      throw new ReferralConflictError();
    application = await repository.reserveCoverage({
      ownerId: target.psychologistId,
      subscriptionId,
      invoiceId,
      periodStart: invoice.periodStart,
      periodEnd: invoice.periodEnd,
      gateway: "stripe",
      mode: gateway.identity.mode,
      accountId: gateway.identity.accountId,
    });
    if (!application) return null;
  }
  const proof = await gateway.voidReferralInvoice({
    ...target.provider,
    invoiceId,
    applicationId: application.id,
    periodStart: application.period_start,
    periodEnd: application.period_end,
  });
  return repository.applyInvoiceCoverage(application.id, proof);
};

let recoveryAfterId: string | undefined;

// Independent of invoice discovery: an interrupted void is no longer an open invoice.
export const recoverReservedReferralCoverage = async (
  identity: StripeIdentity,
  subscriptionIds?: string[],
) => {
  const pending = await prisma.professional_referral_application.findMany({
    where: {
      gateway: "stripe",
      mode: identity.mode,
      account_id: identity.accountId,
      state: "reserved",
      invoice_id: { not: null },
      ...(subscriptionIds
        ? { subscription_id: { in: subscriptionIds } }
        : recoveryAfterId
          ? { id: { gt: recoveryAfterId } }
          : {}),
    },
    orderBy: { id: "asc" },
    take: 10,
  });
  if (!subscriptionIds) recoveryAfterId = pending.length === 10 ? pending.at(-1)?.id : undefined;
  for (const application of pending) {
    try {
      await coverStripeReferralInvoice(application.subscription_id, application.invoice_id!);
    } catch (error) {
      // Keep the reservation and its collection fence. Never fall through to charging.
      console.warn("[BILLING_REFERRAL] Cobertura aguardando conciliacao.", {
        application_ref: stripeOperationReference(application.id),
        ...stripeFailureObservation(error),
      });
    }
  }
};
