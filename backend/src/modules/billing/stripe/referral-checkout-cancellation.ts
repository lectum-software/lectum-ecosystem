import prisma from "@/infra/database/prisma";
import { getStripeGateway } from "../payment-gateway";
import type { StripeIdentity } from "../payment-gateway/stripe-types";
import { OPEN_OPERATION_STATES, StripeBillingError } from "./policy";
import { canCloseUnstartedReferral } from "./referral-cancellation-policy";

const cancelledCode = "referral_checkout_cancelled";

export async function referralDeletionReadiness(userId: string, psychologistId: string) {
  const operations = await prisma.billing_operation.findMany({
    where: { user_id: userId, state: { in: OPEN_OPERATION_STATES } },
    include: { referral_selection: true },
  });
  if (!operations.length) return { hasOpen: false, canClose: false };
  let identity: StripeIdentity;
  try {
    identity = getStripeGateway().identity;
  } catch {
    return { hasOpen: true, canClose: false };
  }
  for (const operation of operations) {
    if (
      operation.psychologist_id !== psychologistId ||
      operation.mode !== identity.mode ||
      operation.account_id !== identity.accountId ||
      !operation.subscription_id
    )
      return { hasOpen: true, canClose: false };
    const [local, registration] = await Promise.all([
      prisma.professional_subscription.findUnique({ where: { id: operation.subscription_id } }),
      prisma.professional_referral_registration.findUnique({
        where: { subscription_id: operation.subscription_id },
      }),
    ]);
    if (!canCloseUnstartedReferral(operation, local, registration))
      return { hasOpen: true, canClose: false };
  }
  return { hasOpen: true, canClose: true };
}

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
    if (!operation.subscription_id) throw new StripeBillingError("billing_operation_pending");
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
    if (!local || !canCloseUnstartedReferral(operation, local, registration))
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
    await tx.professional_referral_action.upsert({
      where: { subscription_id_kind: { subscription_id: local.id, kind: "request_cancelled" } },
      create: {
        subscription_id: local.id,
        recipient_id: profiles[0].id,
        kind: "request_cancelled",
        actor_type: audit ? "admin" : "user",
        actor_id: audit?.adminId ?? userId,
      },
      update: {},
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
