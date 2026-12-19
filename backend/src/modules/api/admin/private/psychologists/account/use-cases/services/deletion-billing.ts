import type { Resolve } from "@/helpers/return";
import prisma from "@/infra/database/prisma";
import { OPEN_OPERATION_STATES, StripeBillingError } from "@/modules/billing/stripe/policy";
import { isUnstartedReferralOperation } from "@/modules/billing/stripe/referral-cancellation-policy";
import { cancelPendingReferralCheckout } from "@/modules/billing/stripe/referral-checkout-cancellation";
import type { IAdminPsychologistAccountStatusActionDTO } from "../../DTOs/IAdminPsychologistAccountDTO";
import type { AdminPsychologistAccountRecord } from "../../repositories/AdminPsychologistAccountRepository";
import { findDeleteBlockingSubscription } from "./account-support";

const billingDependencies = {
  findOperations: async (userId: string) =>
    prisma.billing_operation.findMany({
      where: { user_id: userId, state: { in: OPEN_OPERATION_STATES } },
      include: { referral_selection: true },
    }),
  cancelPendingReferralCheckout,
};

export const deletionReconciliationRequired = (): Resolve => ({
  status: 409,
  success: false,
  code: "account_delete_reconciliation_required",
  error:
    "A conta não foi excluída: há uma operação financeira que ainda precisa de conciliação. Nenhuma cobrança foi ignorada. Confira a assinatura no painel antes de tentar novamente.",
});

/** Only an unstarted referral may be closed by deletion; active contracts require a separate action. */
export async function closeBillingForAdminDeletion(
  data: IAdminPsychologistAccountStatusActionDTO,
  profile: AdminPsychologistAccountRecord,
  dependencies = billingDependencies,
): Promise<Resolve | null> {
  if (
    !data.admin?.id ||
    data.b.confirmation?.trim().toUpperCase() !== "EXCLUIR CONTA" ||
    !data.b.reason?.trim() ||
    data.b.reason.trim().length < 10
  )
    return deletionReconciliationRequired();
  if (findDeleteBlockingSubscription(profile)) return deletionReconciliationRequired();
  const operations = await dependencies.findOperations(profile.user.id);
  // Do not turn unknown provider outcomes into local cancellations.
  if (
    operations.some(
      (operation) =>
        operation.psychologist_id !== profile.id || !isUnstartedReferralOperation(operation),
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
  return null;
}
