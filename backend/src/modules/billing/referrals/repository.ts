import type {
  billing_financial_reconciliation,
  Prisma,
  PrismaClient,
} from "@/external/generated/prisma/client";
import type { ReferralInvoiceProof } from "../payment-gateway/stripe-referral-invoice";
import { storedFinancialReceiptHash } from "../stripe/financial-ledger/policy";
import { qualifiesForReferralReward } from "./eligibility";
import { enqueueReferralNotice } from "./notice-outbox";
import { auditReferralReturn } from "./return-audit";

export class ReferralConflictError extends Error {
  constructor() {
    super("referral_operation_conflict");
  }
}

// Financial writes are internal; public callers never supply receipt evidence.
export class ReferralRepository {
  constructor(private readonly db: PrismaClient) {}

  async applyInvoiceCoverage(applicationId: string, proof: ReferralInvoiceProof) {
    return this.db.$transaction(async (tx) => {
      const snapshot = await tx.professional_referral_application.findUnique({
        where: { id: applicationId },
      });
      if (!snapshot) throw new ReferralConflictError();
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`referral:${snapshot.owner_id}`}, 0))::text`;
      await tx.$queryRaw`SELECT id FROM professional_subscriptions WHERE id = ${snapshot.subscription_id} FOR UPDATE`;
      const application = await tx.professional_referral_application.findUnique({
        where: { id: applicationId },
        include: { credit: true },
      });
      const local = await tx.professional_subscription.findUnique({
        where: { id: snapshot.subscription_id },
      });
      const now = new Date();
      if (
        !application ||
        !local ||
        local.deleted ||
        application.credit.owner_id !== application.owner_id ||
        local.psychologist_id !== application.owner_id ||
        local.gateway !== "stripe" ||
        !["reserved", "applied"].includes(application.state) ||
        application.charged_cents !== 0 ||
        !proof.voided ||
        proof.amountPaid !== 0 ||
        proof.applicationId !== application.id ||
        proof.invoiceId !== application.invoice_id ||
        proof.localSubscriptionId !== local.id ||
        proof.subscriptionId !== local.gateway_subscription_id ||
        application.gateway !== "stripe" ||
        proof.mode !== application.mode ||
        proof.accountId !== application.account_id ||
        local.gateway_mode !== proof.mode ||
        local.gateway_account_id !== proof.accountId ||
        proof.periodStart.getTime() !== application.period_start.getTime() ||
        proof.periodEnd.getTime() !== application.period_end.getTime() ||
        application.period_end <= application.period_start ||
        application.period_start > now
      )
        throw new ReferralConflictError();
      if (application.state === "applied") return application;
      const collection = await tx.billing_operation.findFirst({
        where: {
          subscription_id: local.id,
          gateway: "stripe",
          mode: proof.mode,
          account_id: proof.accountId,
          kind: "collection",
          provider_invoice_id: proof.invoiceId,
        },
      });
      if (collection) throw new ReferralConflictError();
      const applied = await tx.professional_referral_application.update({
        where: { id: application.id },
        data: { state: "applied", applied_at: now },
      });
      // Recovery of an expired covered cycle records history, not renewed access.
      if (application.period_end > now) {
        await tx.professional_subscription.update({
          where: { id: local.id },
          data: {
            status:
              local.status === "cancelada" ||
              local.collection_policy === "manual_credit_cancel_requested_v1"
                ? "cancelada"
                : "ativa",
            current_period_end:
              local.current_period_end && local.current_period_end > application.period_end
                ? local.current_period_end
                : application.period_end,
            billing_grace_ends_at: null,
            billing_issue_started_at: null,
            billing_downgraded_at: null,
            billing_last_notice_key: null,
          },
        });
      }
      await enqueueReferralNotice(tx, {
        ownerId: application.owner_id,
        sourceId: application.id,
        mode: application.mode,
        accountId: application.account_id,
        event: {
          kind: "used",
          periodStart: application.period_start,
          periodEnd: application.period_end,
        },
      });
      return applied;
    });
  }

  async grantFromReceipt(registrationId: string, receiptId: string) {
    return this.db.$transaction((tx) => this.grantReceipt(tx, registrationId, receiptId));
  }

  async grantAfterCompletedScan(
    tx: Prisma.TransactionClient,
    scan: billing_financial_reconciliation,
  ) {
    if (
      process.env.BILLING_REFERRALS_ENABLED !== "true" ||
      scan.state !== "complete" ||
      !scan.receipts_complete ||
      !scan.periods_complete ||
      !scan.scan_started_at ||
      !scan.covered_from ||
      !scan.covered_through ||
      scan.requested_revision !== scan.processed_revision
    )
      return null;
    await tx.$queryRaw`SELECT id FROM psychologist_profiles WHERE id = ${scan.psychologist_id} FOR UPDATE`;
    const registration = await tx.professional_referral_registration.findFirst({
      where: {
        recipient_id: scan.psychologist_id,
        gateway: scan.gateway,
        mode: scan.mode,
        account_id: scan.account_id,
        credit: { is: null },
        state: { in: ["trial", "expired", "cancelled"] },
      },
    });
    if (!registration?.trial_started_at) return null;
    const receipt = await tx.billing_financial_receipt.findFirst({
      where: {
        psychologist_id: registration.recipient_id,
        gateway: scan.gateway,
        mode: scan.mode,
        account_id: scan.account_id,
        amount_paid_cents: { gt: 0 },
      },
      orderBy: [{ paid_at: "asc" }, { id: "asc" }],
    });
    if (
      receipt?.current_state !== "paid" ||
      receipt.refunded_cents !== 0 ||
      receipt.dispute_status !== "none" ||
      !qualifiesForReferralReward({
        trialStartedAt: registration.trial_started_at,
        firstCashPaymentConfirmedAt: receipt.paid_at,
        canonicalPaymentVerified: true,
        cashAmountCents: receipt.amount_paid_cents,
        coveredByReferral: false,
        creditAlreadyGranted: false,
      })
    )
      return null;
    if (receipt.subscription_id !== registration.subscription_id) {
      if (!(await auditReferralReturn(tx, registration, receipt, true))) return null;
    } else {
      if (
        receipt.subscription_id !== scan.subscription_id ||
        scan.covered_from > registration.trial_started_at ||
        receipt.observed_at < scan.scan_started_at ||
        receipt.paid_at > scan.covered_through
      )
        return null;
      const otherContract = await tx.professional_subscription.findFirst({
        where: {
          psychologist_id: registration.recipient_id,
          id: { not: registration.subscription_id },
          source: { in: ["stripe", "mercadopago"] },
        },
      });
      if (otherContract) return null;
    }
    return this.grantReceipt(tx, registration.id, receipt.id);
  }

  private async grantReceipt(
    tx: Prisma.TransactionClient,
    registrationId: string,
    receiptId: string,
  ) {
    const owner = await tx.professional_referral_registration.findUnique({
      where: { id: registrationId },
    });
    if (!owner) throw new ReferralConflictError();
    await tx.$queryRaw`SELECT id FROM psychologist_profiles WHERE id = ${owner.recipient_id} FOR UPDATE`;
    await tx.$queryRaw`
        SELECT id FROM professional_referral_registrations
        WHERE id = ${registrationId} FOR UPDATE`;
    const registration = await tx.professional_referral_registration.findUnique({
      where: { id: registrationId },
      include: { credit: true, code: true },
    });
    if (!registration) throw new ReferralConflictError();
    if (registration.credit) {
      if (registration.credit.receipt_id !== receiptId) throw new ReferralConflictError();
      // A later refund must not retract an already granted benefit.
      return registration.credit;
    }
    const receipt = await tx.billing_financial_receipt.findUnique({ where: { id: receiptId } });
    const subscription = receipt
      ? await tx.professional_subscription.findUnique({
          where: { id: receipt.subscription_id },
        })
      : null;
    if (
      receipt &&
      receipt.subscription_id !== registration.subscription_id &&
      !(await auditReferralReturn(tx, registration, receipt))
    )
      throw new ReferralConflictError();
    if (
      !receipt ||
      !subscription ||
      receipt.gateway !== "stripe" ||
      !["test", "live"].includes(receipt.mode) ||
      receipt.paid_at.getTime() > Date.now() ||
      receipt.invoice_paid_at.getTime() > Date.now() ||
      receipt.price_version_id !== subscription.price_version_id ||
      subscription.psychologist_id !== registration.recipient_id ||
      registration.code.owner_id !== registration.referrer_id ||
      receipt.subscription_id !== subscription.id ||
      receipt.psychologist_id !== registration.recipient_id ||
      receipt.gateway !== registration.gateway ||
      receipt.mode !== registration.mode ||
      receipt.account_id !== registration.account_id ||
      receipt.gateway !== subscription.gateway ||
      receipt.mode !== subscription.gateway_mode ||
      receipt.account_id !== subscription.gateway_account_id ||
      receipt.provider_subscription_id !== subscription.gateway_subscription_id ||
      receipt.currency !== subscription.contracted_currency ||
      !registration.trial_started_at ||
      !["trial", "expired", "cancelled"].includes(registration.state) ||
      !qualifiesForReferralReward({
        trialStartedAt: registration.trial_started_at,
        firstCashPaymentConfirmedAt: receipt.paid_at,
        canonicalPaymentVerified:
          receipt.current_state === "paid" &&
          receipt.refunded_cents === 0 &&
          receipt.dispute_status === "none" &&
          storedFinancialReceiptHash(receipt) === receipt.immutable_hash,
        cashAmountCents: receipt.amount_paid_cents,
        coveredByReferral: false,
        creditAlreadyGranted: false,
      })
    )
      throw new ReferralConflictError();

    const covered = await tx.professional_referral_application.findFirst({
      where: {
        gateway: receipt.gateway,
        mode: receipt.mode,
        account_id: receipt.account_id,
        invoice_id: receipt.invoice_id,
      },
    });
    const first = await tx.billing_financial_receipt.findFirst({
      where: {
        psychologist_id: registration.recipient_id,
        gateway: registration.gateway,
        mode: registration.mode,
        account_id: registration.account_id,
        amount_paid_cents: { gt: 0 },
      },
      orderBy: [{ paid_at: "asc" }, { id: "asc" }],
    });
    if (covered || first?.id !== receipt.id) throw new ReferralConflictError();
    const credit = await tx.professional_referral_credit.create({
      data: {
        registration_id: registration.id,
        owner_id: registration.referrer_id,
        receipt_id: receipt.id,
        granted_at: receipt.paid_at,
      },
    });
    await tx.professional_referral_registration.update({
      where: { id: registration.id },
      data: { state: "qualified" },
    });
    await enqueueReferralNotice(tx, {
      ownerId: registration.referrer_id,
      sourceId: credit.id,
      mode: registration.mode,
      accountId: registration.account_id,
      event: { kind: "earned" },
    });
    return credit;
  }

  async reserveCoverage(input: {
    ownerId: string;
    subscriptionId: string;
    invoiceId: string;
    periodStart: Date;
    periodEnd: Date;
    gateway: string;
    mode: string;
    accountId: string;
  }) {
    if (
      !input.invoiceId ||
      !Number.isFinite(input.periodStart.getTime()) ||
      !Number.isFinite(input.periodEnd.getTime()) ||
      input.periodEnd <= input.periodStart
    )
      throw new ReferralConflictError();
    return this.db.$transaction(async (tx) => {
      // Serialize across subscriptions belonging to the same professional.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`referral:${input.ownerId}`}, 0))::text`;
      await tx.$queryRaw`SELECT id FROM professional_subscriptions WHERE id = ${input.subscriptionId} FOR UPDATE`;
      const subscription = await tx.professional_subscription.findUnique({
        where: { id: input.subscriptionId },
      });
      if (
        !subscription ||
        subscription.deleted ||
        subscription.psychologist_id !== input.ownerId ||
        subscription.gateway !== input.gateway ||
        subscription.gateway_mode !== input.mode ||
        subscription.gateway_account_id !== input.accountId
      )
        throw new ReferralConflictError();
      const existing = await tx.professional_referral_application.findUnique({
        where: {
          subscription_id_period_start: {
            subscription_id: input.subscriptionId,
            period_start: input.periodStart,
          },
        },
      });
      if (existing) {
        if (
          existing.owner_id !== input.ownerId ||
          existing.invoice_id !== input.invoiceId ||
          existing.period_end.getTime() !== input.periodEnd.getTime() ||
          existing.gateway !== input.gateway ||
          existing.mode !== input.mode ||
          existing.account_id !== input.accountId
        )
          throw new ReferralConflictError();
        return existing;
      }
      const overlap = await tx.professional_referral_application.findFirst({
        where: {
          owner_id: input.ownerId,
          period_start: { lt: input.periodEnd },
          period_end: { gt: input.periodStart },
        },
      });
      const collection = await tx.billing_operation.findFirst({
        where: {
          subscription_id: input.subscriptionId,
          gateway: input.gateway,
          mode: input.mode,
          account_id: input.accountId,
          provider_invoice_id: input.invoiceId,
          kind: "collection",
        },
      });
      // Even a failed payment operation needs reconciliation before any coverage.
      if (overlap || collection) throw new ReferralConflictError();
      const credit = await tx.professional_referral_credit.findFirst({
        where: {
          owner_id: input.ownerId,
          application: { is: null },
          registration: { gateway: input.gateway, mode: input.mode, account_id: input.accountId },
        },
        orderBy: [{ granted_at: "asc" }, { id: "asc" }],
      });
      if (!credit) return null;
      return tx.professional_referral_application.create({
        data: {
          credit_id: credit.id,
          owner_id: input.ownerId,
          subscription_id: input.subscriptionId,
          gateway: input.gateway,
          mode: input.mode,
          account_id: input.accountId,
          invoice_id: input.invoiceId,
          period_start: input.periodStart,
          period_end: input.periodEnd,
        },
      });
    });
  }
}
