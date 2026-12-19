import type { BillingReferralState, ProfessionalSubscription } from "@/api/generator/types/billing";
import {
  isAdministrativeCourtesySubscription,
  isProfessionalSubscriptionActive,
} from "@/utils/psychologist-onboarding";
import { isReferralIdentityBlocked } from "@/utils/referral-subscription";

export function referralIneligibilityCopy(
  subscriptions?: ProfessionalSubscription[],
  referral?: BillingReferralState | null,
) {
  if (isReferralIdentityBlocked(referral)) {
    return "Sua indicação não foi concluída: o programa não permite indicação entre contas com o mesmo CPF. Acesse Minha assinatura para cancelar a solicitação ou falar com o suporte.";
  }
  if (referral && ["active", "active_no_renewal"].includes(referral.state)) {
    return "Você está no período de teste grátis. Para indicar colegas e receber meses grátis, é necessário ter uma assinatura paga do Plano Profissional.";
  }
  if (referral?.blocks_upgrade) {
    return "Sua indicação recebida ainda está em acompanhamento. Confira a situação em Minha assinatura. Para indicar colegas, é necessário ter uma assinatura paga do Plano Profissional.";
  }
  const professional = subscriptions?.filter(isProfessionalSubscriptionActive) ?? [];
  if (professional.length > 0 && professional.every(isAdministrativeCourtesySubscription)) {
    return "Você está no período de cortesia. Para participar do programa de indicação, é necessário ter uma assinatura paga do Plano Profissional.";
  }
  if (subscriptions !== undefined && professional.length === 0) {
    return "Você está no plano gratuito. Para participar do programa de indicação, é necessário ter uma assinatura paga do Plano Profissional.";
  }
  return null;
}
