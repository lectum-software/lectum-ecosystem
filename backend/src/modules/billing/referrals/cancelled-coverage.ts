import prisma from "@/infra/database/prisma";
import { withSerializableTransaction } from "@/utils/prisma-transaction";
import { FREE_PLAN_SLUG } from "../free-subscription";
import { getStripeGateway } from "../payment-gateway";
import type { StripeCanonicalSubscription } from "../payment-gateway/stripe-types";
import { storedFinancialReceiptHash } from "../stripe/financial-ledger/policy";
import { TERMINAL_OPERATION_STATES } from "../stripe/recovery-policy";
import { enqueueReferralNotice } from "./notice-outbox";
import { ReferralConflictError } from "./repository";

const DAY = 86_400_000;

// Internal canonical evidence only. This path never calls a payment/create API.
export const applyCancelledReferralCredit = async (input: {
  subscriptionId: string;
  remote: StripeCanonicalSubscription;
  observedAt: Date;
}) =>
  withSerializableTransaction(async (tx) => {
    const now = new Date();
    const remote = input.remote;
    if (
      !Number.isFinite(input.observedAt.getTime()) ||
      input.observedAt > now ||
      now.getTime() - input.observedAt.getTime() > 120_000 ||
      remote.gatewayStatus !== "canceled"
    )
      throw new ReferralConflictError();
    const snapshot = await tx.professional_subscription.findUnique({
      where: { id: input.subscriptionId },
    });
    if (!snapshot) throw new ReferralConflictError();
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`referral:${snapshot.psychologist_id}`}, 0))::text`;
    await tx.$queryRaw`SELECT id FROM professional_subscriptions WHERE id = ${snapshot.id} FOR UPDATE`;
    const local = await tx.professional_subscription.findUniqueOrThrow({
      where: { id: snapshot.id },
      include: { psychologist: { include: { user: true } } },
    });
    const scope = { gateway: "stripe", mode: remote.mode, account_id: remote.accountId };
    const price = local.price_version_id
      ? await tx.billing_price_version.findFirst({
          where: { id: local.price_version_id, ...scope },
        })
      : null;
    const customer = await tx.billing_customer.findFirst({
      where: {
        user_id: local.psychologist.user_id,
        external_customer_id: remote.customerId,
        ...scope,
      },
    });
    if (
      local.deleted ||
      local.psychologist.deleted ||
      local.psychologist.user.deleted ||
      !local.psychologist.user.active ||
      local.status !== "cancelada" ||
      local.source !== "stripe" ||
      local.gateway !== "stripe" ||
      local.gateway_mode !== remote.mode ||
      local.gateway_account_id !== remote.accountId ||
      local.gateway_subscription_id !== remote.subscriptionId ||
      remote.localSubscriptionId !== local.id ||
      !price ||
      !customer ||
      price.plan_id !== local.plan_id ||
      price.external_price_id !== remote.priceId ||
      price.amount_cents !== remote.amountCents ||
      price.amount_cents !== local.contracted_amount_cents ||
      price.currency !== "BRL" ||
      remote.currency !== "BRL" ||
      local.contracted_currency !== "BRL" ||
      price.interval !== "month" ||
      remote.interval !== "month" ||
      local.contracted_interval !== "month" ||
      price.interval_count !== 1 ||
      local.contracted_interval_count !== 1
    )
      throw new ReferralConflictError();
    // A restored free plan is not conflicting professional coverage.
    const other = await tx.professional_subscription.findFirst({
      where: {
        psychologist_id: local.psychologist_id,
        id: { not: local.id },
        deleted: false,
        plan: { slug: { not: FREE_PLAN_SLUG } },
        OR: [{ status: { notIn: ["cancelada", "inativa"] } }, { current_period_end: { gt: now } }],
      },
    });
    const pending = await tx.billing_operation.findFirst({
      where: {
        user_id: local.psychologist.user_id,
        state: { notIn: TERMINAL_OPERATION_STATES },
      },
    });
    if (other || pending) return null;
    const credit = await tx.professional_referral_credit.findFirst({
      where: {
        owner_id: local.psychologist_id,
        application: { is: null },
        registration: { ...scope, referrer_id: local.psychologist_id, state: "qualified" },
      },
      orderBy: [{ granted_at: "asc" }, { id: "asc" }],
    });
    if (!credit) return null;
    // granted_at is the canonical receipt's paid_at, not worker execution time.
    const previous = await tx.professional_referral_application.findFirst({
      where: {
        subscription_id: local.id,
        owner_id: local.psychologist_id,
        ...scope,
        state: "applied",
      },
      orderBy: { period_end: "desc" },
    });
    const paid = await tx.billing_financial_receipt.findFirst({
      where: {
        ...scope,
        subscription_id: local.id,
        psychologist_id: local.psychologist_id,
        current_state: "paid",
        amount_paid_cents: { gt: 0 },
      },
      orderBy: { period_end: "desc" },
    });
    if (
      paid &&
      (paid.immutable_hash !== storedFinancialReceiptHash(paid) ||
        paid.provider_subscription_id !== remote.subscriptionId)
    )
      throw new ReferralConflictError();
    if (remote.latestInvoicePaid && !remote.latestInvoicePaymentVerified && !paid) return null;
    const periodStart = new Date(
      Math.max(
        local.current_period_end?.getTime() ?? 0,
        previous?.period_end.getTime() ?? 0,
        paid?.period_end.getTime() ?? 0,
        remote.latestInvoicePaymentVerified && remote.latestInvoiceAmountPaid > 0
          ? (remote.latestInvoicePeriodEnd?.getTime() ?? 0)
          : 0,
        credit.granted_at.getTime(),
      ),
    );
    if (periodStart > now) return null;
    const periodEnd = new Date(periodStart.getTime() + 30 * DAY);
    const overlap = await tx.professional_referral_application.findFirst({
      where: {
        owner_id: local.psychologist_id,
        period_start: { lt: periodEnd },
        period_end: { gt: periodStart },
      },
    });
    if (overlap) throw new ReferralConflictError();
    const application = await tx.professional_referral_application.create({
      data: {
        ...scope,
        credit_id: credit.id,
        owner_id: local.psychologist_id,
        subscription_id: local.id,
        period_start: periodStart,
        period_end: periodEnd,
        invoice_id: null,
        state: "applied",
        applied_at: now,
        charged_cents: 0,
      },
    });
    await tx.professional_subscription.update({
      where: { id: local.id },
      data: {
        current_period_end: periodEnd,
        ...(periodEnd > now
          ? {
              billing_grace_ends_at: null,
              billing_issue_started_at: null,
              billing_downgraded_at: null,
              billing_last_notice_key: null,
            }
          : {}),
      },
    });
    await enqueueReferralNotice(tx, {
      ownerId: local.psychologist_id,
      sourceId: application.id,
      mode: remote.mode,
      accountId: remote.accountId,
      event: { kind: "used", periodStart, periodEnd },
    });
    return application;
  });

let afterId: string | undefined;

// Earned rights survive disabling new referrals. Each tick advances at most one cycle per contract.
export const processCancelledReferralCredits = async () => {
  const gateway = getStripeGateway();
  await gateway.verifyIdentity();
  const rows = await prisma.professional_subscription.findMany({
    where: {
      gateway: "stripe",
      source: "stripe",
      gateway_mode: gateway.identity.mode,
      gateway_account_id: gateway.identity.accountId,
      deleted: false,
      status: "cancelada",
      gateway_subscription_id: { not: null },
      ...(afterId ? { id: { gt: afterId } } : {}),
      OR: [{ current_period_end: null }, { current_period_end: { lte: new Date() } }],
    },
    orderBy: { id: "asc" },
    take: 25,
  });
  afterId = rows.length === 25 ? rows.at(-1)?.id : undefined;
  for (const local of rows) {
    const credit = await prisma.professional_referral_credit.findFirst({
      where: {
        owner_id: local.psychologist_id,
        application: { is: null },
        registration: {
          gateway: "stripe",
          mode: gateway.identity.mode,
          account_id: gateway.identity.accountId,
        },
      },
      select: { id: true },
    });
    if (!credit) continue;
    try {
      const remote = await gateway.getStripeSubscription(local.gateway_subscription_id!);
      await applyCancelledReferralCredit({
        subscriptionId: local.id,
        remote,
        observedAt: new Date(),
      });
    } catch {
      console.warn("[BILLING_REFERRAL] Credito apos cancelamento aguardando conciliacao.");
    }
  }
};
