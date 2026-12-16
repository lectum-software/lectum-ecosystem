import type {
  billing_financial_receipt,
  Prisma,
  professional_referral_registration,
} from "@/external/generated/prisma/client";

// Caller holds the recipient profile lock before any reconciliation/registration lock.
// A return keeps the original registration and dates; only its cash receipt is new.
export async function auditReferralReturn(
  tx: Prisma.TransactionClient,
  registration: professional_referral_registration,
  receipt: billing_financial_receipt,
  enqueueMissing = false,
) {
  if (!registration.trial_started_at || receipt.subscription_id === registration.subscription_id)
    return false;
  const contracts = await tx.professional_subscription.findMany({
    where: {
      psychologist_id: registration.recipient_id,
      source: { in: ["stripe", "mercadopago", "admin_grant"] },
    },
    orderBy: { id: "asc" },
  });
  const original = contracts.find((row) => row.id === registration.subscription_id);
  const returning = contracts.find((row) => row.id === receipt.subscription_id);
  if (
    original?.status !== "cancelada" ||
    !returning ||
    returning.createdAt < registration.trial_started_at ||
    contracts.some(
      (row) =>
        row.source !== "stripe" ||
        row.gateway !== registration.gateway ||
        row.gateway_mode !== registration.mode ||
        row.gateway_account_id !== registration.account_id ||
        !row.gateway_subscription_id,
    )
  )
    return false;
  let ready = true;
  for (const contract of contracts) {
    const key = {
      gateway: registration.gateway,
      mode: registration.mode,
      account_id: registration.account_id,
      subscription_id: contract.id,
    };
    const scan = await tx.billing_financial_reconciliation.findUnique({
      where: { gateway_mode_account_id_subscription_id: key },
    });
    if (
      scan &&
      (scan.psychologist_id !== registration.recipient_id ||
        scan.provider_subscription_id !== contract.gateway_subscription_id)
    )
      return false;
    const complete =
      scan?.state === "complete" &&
      scan.receipts_complete &&
      scan.periods_complete &&
      scan.requested_revision === scan.processed_revision &&
      scan.scan_started_at &&
      scan.covered_from &&
      scan.covered_through;
    if (complete && scan.covered_through! >= receipt.paid_at) {
      if (
        (contract.id === original.id && scan.covered_from! > registration.trial_started_at) ||
        (contract.id !== original.id && scan.covered_from! < registration.trial_started_at) ||
        (contract.id === returning.id &&
          (scan.covered_from! > receipt.paid_at || receipt.observed_at < scan.scan_started_at!))
      )
        return false;
      continue;
    }
    ready = false;
    if (!enqueueMissing) continue;
    if (!scan) {
      await tx.billing_financial_reconciliation.create({
        data: {
          ...key,
          psychologist_id: registration.recipient_id,
          provider_subscription_id: contract.gateway_subscription_id!,
        },
      });
    } else if (scan.state === "complete") {
      // Do not reset active scans or operational review failures on every callback.
      await tx.billing_financial_reconciliation.update({
        where: { id: scan.id },
        data: {
          state: "pending",
          requested_revision: { increment: 1 },
          cursor: null,
          scan_started_at: null,
          covered_from: null,
          covered_through: null,
          receipts_complete: false,
          periods_complete: false,
          adjustments_complete: false,
          invoice_count: 0,
          receipt_count: 0,
          excluded_count: 0,
          next_attempt_at: new Date(),
          last_error_code: null,
        },
      });
    }
  }
  return ready;
}
