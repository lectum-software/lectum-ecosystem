import type { Prisma } from "@/external/generated/prisma/client";
import type { StripeCanonicalSubscription } from "@/modules/billing/payment-gateway/stripe-types";
export async function captureStripeHistory(
  tx: Prisma.TransactionClient,
  pro: string,
  subscription: string,
  remote: StripeCanonicalSubscription,
) {
  if (process.env.MUSE_HISTORY_CAPTURE_ENABLED !== "true") return;
  const [coverage] = await tx.$queryRaw<Array<{ enabled: boolean; enabled_since: Date | null }>>`
    SELECT enabled,enabled_since FROM muse_history_coverage WHERE id=1`;
  if (!coverage?.enabled || !coverage.enabled_since) return;
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${subscription},9085))::text`;
  const state =
    remote.gatewayStatus === "canceled"
      ? "cancelled"
      : remote.cancelAtPeriodEnd
        ? "scheduled"
        : "not_scheduled";
  const [previous] = await tx.$queryRaw<Array<{ id: bigint; facts: { state: string } }>>`
    SELECT id,facts FROM muse_history_events WHERE entity_id=${subscription} AND kind='cancellation_state_observed'
      AND observed_at>=${coverage.enabled_since} ORDER BY id DESC LIMIT 1`;
  if (previous?.facts.state !== state) {
    const dedupe = `cancellation:${subscription}:${previous?.id ?? "initial"}:${state}`;
    await tx.$executeRaw`SELECT muse_history_append(${pro},'cancellation_state_observed',${subscription},${dedupe},
      NULL,'observed_state',${JSON.stringify({ state })}::jsonb)`;
    if (state !== "not_scheduled" || previous) {
      const kind =
        state === "cancelled"
          ? "subscription_cancelled"
          : state === "scheduled"
            ? "cancellation_scheduled"
            : "cancellation_schedule_removed";
      await tx.$executeRaw`SELECT muse_history_append(${pro},${kind},${subscription},${`${dedupe}:event`},
        ${previous ? new Date() : null}::timestamptz,${previous ? "observed_transition" : "first_observed_state_date_unknown"},'{}'::jsonb)`;
    }
  }
  if (
    remote.latestInvoiceBillingReason === "subscription_cycle" &&
    remote.latestInvoicePaymentVerified &&
    remote.latestInvoiceId &&
    remote.latestInvoicePaidAt &&
    remote.latestInvoicePaidAt >= coverage.enabled_since
  ) {
    await tx.$executeRaw`SELECT muse_history_append(${pro},'subscription_renewed',${subscription},
      ${`renewal:${subscription}:${remote.latestInvoiceId}`},${remote.latestInvoicePaidAt},'verified_subscription_cycle','{}'::jsonb)`;
  }
}
