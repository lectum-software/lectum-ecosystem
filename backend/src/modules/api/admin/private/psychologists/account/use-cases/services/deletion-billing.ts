import type { Resolve } from "@/helpers/return";
import prisma from "@/infra/database/prisma";
import { OPEN_OPERATION_STATES, StripeBillingError } from "@/modules/billing/stripe/policy";
import { cancelPendingReferralCheckout } from "@/modules/billing/stripe/referral-checkout-cancellation";
import { cancelSubscription } from "../../../billing/use-cases/services";
import type { IAdminPsychologistAccountStatusActionDTO } from "../../DTOs/IAdminPsychologistAccountDTO";
import type { AdminPsychologistAccountRecord } from "../../repositories/AdminPsychologistAccountRepository";

const billingDependencies = {
  findOperations: async (userId: string) =>
    prisma.billing_operation.findMany({
      where: { user_id: userId, state: { in: OPEN_OPERATION_STATES } },
      include: { referral_selection: true },
    }),
  cancelPendingReferralCheckout,
  cancelSubscription,
};

export const deletionReconciliationRequired = (): Resolve => ({
  status: 409,
  success: false,
  error:
    "A conta não foi excluída: há uma operação financeira que ainda precisa de conciliação. Nenhuma cobrança foi ignorada. Confira a assinatura no painel antes de tentar novamente.",
});

/** Explicit admin deletion closes supported billing first; the final deletion rechecks under lock. */
export async function closeBillingForAdminDeletion(
  data: IAdminPsychologistAccountStatusActionDTO,
  profile: AdminPsychologistAccountRecord,
  dependencies = billingDependencies,
): Promise<Resolve | null> {
  if (
    !data.admin?.id ||
    data.b.close_billing !== true ||
    data.b.confirmation?.trim().toUpperCase() !== "EXCLUIR CONTA" ||
    !data.b.reason?.trim() ||
    data.b.reason.trim().length < 10
  )
    return deletionReconciliationRequired();
  const operations = await dependencies.findOperations(profile.user.id);
  // Do not turn unknown provider outcomes into local cancellations.
  if (
    operations.some(
      (operation) =>
        operation.psychologist_id !== profile.id ||
        operation.state !== "processing" ||
        operation.last_error_code !== "referral_pending_validation" ||
        !operation.referral_selection,
    )
  )
    return deletionReconciliationRequired();
  for (const operation of operations) {
    try {
      await dependencies.cancelPendingReferralCheckout(profile.user.id, operation.id, undefined, {
        adminId: data.admin.id,
        reason: data.b.reason,
      });
    } catch (failure) {
      if (failure instanceof StripeBillingError) return deletionReconciliationRequired();
      throw failure;
    }
  }
  for (const subscription of profile.subscriptions) {
    if (!subscription.gateway_subscription_id) {
      if (
        subscription.status === "inadimplente" ||
        subscription.gateway ||
        subscription.source === "mercadopago"
      )
        return deletionReconciliationRequired();
      continue;
    }
    const result = await dependencies.cancelSubscription(
      Object.assign(Object.create(data) as typeof data, {
        admin: data.admin,
        auth: data.admin,
        b: {
          confirmation: "ENCERRAR AGORA",
          mode: "immediate" as const,
          subscription_id: subscription.id,
          reason: data.b.reason,
        },
      }),
    );
    if (result.status !== 200) return result;
  }
  return null;
}
