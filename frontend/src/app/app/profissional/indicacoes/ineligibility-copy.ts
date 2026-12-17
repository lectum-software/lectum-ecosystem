import type { ProfessionalSubscription } from "@/api/generator/types/billing";
import {
  isAdministrativeCourtesySubscription,
  isProfessionalSubscriptionActive,
} from "@/utils/psychologist-onboarding";
import { hasSubscriptionBenefits } from "@/utils/subscription-period";

export function referralIneligibilityCopy(subscriptions?: ProfessionalSubscription[]) {
  const professional = subscriptions?.filter(isProfessionalSubscriptionActive) ?? [];
  if (professional.length > 0 && professional.every(isAdministrativeCourtesySubscription)) {
    return "Você está no período de cortesia. Para participar do programa de indicação, é necessário ter uma assinatura paga do Plano Profissional.";
  }
  if (
    professional.length === 0 &&
    subscriptions?.some(
      (subscription) =>
        subscription.plan?.slug === "gratuito" &&
        subscription.plan.active !== false &&
        hasSubscriptionBenefits(subscription),
    )
  ) {
    return "Você está no plano gratuito. Para participar do programa de indicação, é necessário ter uma assinatura paga do Plano Profissional.";
  }
  return null;
}
