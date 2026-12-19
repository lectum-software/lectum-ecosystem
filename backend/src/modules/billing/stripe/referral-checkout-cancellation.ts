import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import type { StripeIdentity } from "../payment-gateway/stripe-types";
import { StripeBillingError } from "./policy";

const cancelledCode = "referral_checkout_cancelled";

/** Only pre-activation enrollment is local. Never cancel an ambiguous provider subscription here. */
export async function cancelPendingReferralCheckout(
  userId: string,
  operationId: string,
  identity: StripeIdentity = getStripeGateway().identity,
  audit?: { adminId: string; reason: string },
) {
  return prisma.$transaction(async (tx) => {
    const profiles = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM psychologist_profiles WHERE user_id = ${userId} AND deleted = false FOR UPDATE`;
    if (profiles.length !== 1) throw new StripeBillingError("billing_operation_not_found", 404);
    await tx.$queryRaw`SELECT id FROM billing_operations WHERE id = ${operationId} FOR UPDATE`;
    const operation = await tx.billing_operation.findFirst({
      where: {
        id: operationId,
        user_id: userId,
        psychologist_id: profiles[0].id,
        gateway: "stripe",
        mode: identity.mode,
        account_id: identity.accountId,
        kind: "checkout",
        intent: "subscription",
      },
      include: { referral_selection: true },
    });
    if (!operation) throw new StripeBillingError("billing_operation_not_found", 404);
    if (operation.state === "failed" && operation.last_error_code === cancelledCode)
      return { cancelled: true };
    if (
      operation.state !== "processing" ||
      operation.last_error_code !== "referral_pending_validation" ||
      !operation.referral_selection ||
      !operation.subscription_id ||
      !operation.provider_setup_intent_id ||
      !operation.provider_payment_method_id ||
      operation.provider_subscription_id ||
      operation.provider_intent_id ||
      operation.provider_invoice_id ||
      (operation.lease_until && operation.lease_until > new Date())
    )
      throw new StripeBillingError("billing_operation_pending");
    const local = await tx.professional_subscription.findFirst({
      where: {
        id: operation.subscription_id,
        psychologist_id: profiles[0].id,
        deleted: false,
        gateway: "stripe",
        gateway_mode: identity.mode,
        gateway_account_id: identity.accountId,
        status: "inativa",
        gateway_subscription_id: null,
        current_period_end: null,
      },
    });
    const registration = await tx.professional_referral_registration.findUnique({
      where: { subscription_id: operation.subscription_id },
    });
    if (
      !local ||
      (registration &&
        (registration.state !== "pending_validation" ||
          registration.trial_started_at ||
          registration.recipient_id !== profiles[0].id ||
          registration.gateway !== "stripe" ||
          registration.mode !== identity.mode ||
          registration.account_id !== identity.accountId))
    )
      throw new StripeBillingError("billing_operation_pending");
    // The profile/operation lock is shared with activation. Invalidating the lease fences stale workers.
    await tx.billing_operation.update({
      where: { id: operation.id },
      data: {
        state: "failed",
        last_error_code: cancelledCode,
        completed_at: new Date(),
        lease_token: null,
        lease_until: null,
      },
    });
    if (registration)
      await tx.professional_referral_registration.update({
        where: { id: registration.id },
        data: { state: "cancelled" },
      });
    await tx.professional_subscription.update({
      where: { id: local.id },
      data: { status: "cancelada" },
    });
    if (audit)
      await tx.admin_activity_log.create({
        data: {
          admin_id: audit.adminId,
          action: "psychologist_referral_checkout_cancelled",
          area: "assinatura",
          domain: "psychologist_account",
          target_id: userId,
          target_type: "psychologist",
          source: "admin_panel",
          reason: audit.reason,
          changed_fields: ["Cadastro de assinatura", "Indicação"],
          safe_before: { status: operation.state },
          safe_after: { status: "cancelled" },
          metadata: { operation_id: operation.id, subscription_id: local.id },
        },
      });
    // Preserve consent, identity history and the already-confirmed SetupIntent. No charge/refund.
    return { cancelled: true };
  });
}
