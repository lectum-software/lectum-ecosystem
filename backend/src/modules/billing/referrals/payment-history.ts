import type { professional_referral_application } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import type { professional_subscription } from "@/interfaces/objects";
import type { BillingPaymentHistoryItem } from "@/modules/api/private/psychologist/billing/subscription/repositories/interfaces/ISubscriptionRepository";
import { invoiceGatewayScopes } from "../invoices/gateway-scope";

export function referralCoverageHistoryItem(
  row: professional_referral_application,
  subscription: professional_subscription,
  now = new Date(),
): BillingPaymentHistoryItem | null {
  if (
    row.owner_id !== subscription.psychologist_id ||
    row.subscription_id !== subscription.id ||
    row.gateway !== "stripe" ||
    subscription.gateway !== "stripe" ||
    row.mode !== subscription.gateway_mode ||
    row.account_id !== subscription.gateway_account_id ||
    !["test", "live"].includes(row.mode) ||
    row.state !== "applied" ||
    row.charged_cents !== 0 ||
    !row.applied_at ||
    !Number.isFinite(row.applied_at.getTime()) ||
    row.applied_at > now ||
    !Number.isFinite(row.period_start.getTime()) ||
    !Number.isFinite(row.period_end.getTime()) ||
    row.period_end <= row.period_start
  )
    return null;
  return {
    id: `referral:${row.id}`,
    title: "Mês coberto por indicação",
    description: "Benefício aplicado sem cobrança.",
    amount_cents: 0,
    status: "processado",
    status_label: "Coberto por indicação",
    occurred_at: row.applied_at,
    gateway: "stripe",
    mode: row.mode as "test" | "live",
    external_id: `referral:${row.id}`,
    subscription_id: row.subscription_id,
  };
}

export async function ownedReferralCoverageHistory(
  psychologistId: string,
  subscriptions: professional_subscription[],
) {
  const mode = process.env.STRIPE_ENV === "live" ? "live" : "test";
  const scope = invoiceGatewayScopes(mode).find((item) => item.gateway === "stripe");
  if (!scope) return [];
  const contracts = new Map(
    subscriptions
      .filter(
        (item) =>
          item.id &&
          !item.deleted &&
          item.psychologist_id === psychologistId &&
          item.gateway === "stripe" &&
          item.gateway_mode === scope.mode &&
          item.gateway_account_id === scope.accountId,
      )
      .map((item) => [item.id!, item]),
  );
  if (!contracts.size) return [];
  const rows = await prisma.professional_referral_application.findMany({
    where: {
      owner_id: psychologistId,
      gateway: "stripe",
      mode: scope.mode,
      account_id: scope.accountId,
      subscription_id: { in: [...contracts.keys()] },
      state: "applied",
      charged_cents: 0,
      applied_at: { lte: new Date() },
      credit: {
        owner_id: psychologistId,
        registration: {
          referrer_id: psychologistId,
          gateway: "stripe",
          mode: scope.mode,
          account_id: scope.accountId,
        },
      },
    },
    orderBy: [{ applied_at: "desc" }, { id: "desc" }],
    take: 100,
  });
  return rows
    .map((row) => referralCoverageHistoryItem(row, contracts.get(row.subscription_id)!))
    .filter((item): item is BillingPaymentHistoryItem => item !== null);
}
