import type {
  BillingCurrentResponse,
  BillingReferralState,
  ProfessionalSubscription,
} from "@/api/generator/types/billing";
import { hasSubscriptionBenefits } from "./subscription-period";

export const hasReferralTrialScreen = (referral?: BillingReferralState | null) =>
  Boolean(
    referral &&
      [
        "card",
        "address",
        "whatsapp",
        "registry",
        "processing",
        "review",
        "active",
        "active_no_renewal",
      ].includes(referral.state),
  );

export const blocksReferralUpgrade = (billing?: BillingCurrentResponse) =>
  Boolean(billing?.referral?.blocks_upgrade || billing?.referral_registration_pending);

// An actionable payment contract is not necessarily the user's effective access plan.
export function referralEffectiveSubscription(
  current: ProfessionalSubscription | null,
  referral?: BillingReferralState | null,
) {
  return referral &&
    !hasReferralTrialScreen(referral) &&
    current?.plan?.slug === "profissional" &&
    !hasSubscriptionBenefits(current)
    ? null
    : current;
}

export const isReferralIdentityBlocked = (referral?: BillingReferralState | null) =>
  referral?.state === "review" && referral.block_reason === "same_cpf";

export const canRefreshReferralStatus = (referral: BillingReferralState) =>
  !["active", "active_no_renewal"].includes(referral.state) && !isReferralIdentityBlocked(referral);

export const referralSubscriptionCopy = (referral: BillingReferralState) => {
  if (isReferralIdentityBlocked(referral)) {
    return {
      title: "Indicação não concluída",
      description: "O programa não permite indicação entre contas com o mesmo CPF.",
      notice: "Seu teste grátis não foi iniciado",
      message:
        "Você pode cancelar esta solicitação sem excluir sua conta. Se acredita que há um erro nos dados cadastrais, fale com o suporte.",
      action: {
        label: "Falar com o suporte",
        href: "mailto:suporte@lectum.com.br?subject=Indicacao%20nao%20concluida",
      },
    };
  }
  switch (referral.state) {
    case "active":
      return {
        title: "Período de teste grátis",
        description: "Aproveite os benefícios do Plano Profissional durante seus 30 dias de teste.",
        notice: "Teste grátis vigente",
        message:
          "A renovação está programada para o fim do teste. Você pode cancelar a renovação antes dessa data.",
        action: null,
      };
    case "active_no_renewal":
      return {
        title: "Período de teste grátis",
        description: "Seus benefícios continuam disponíveis até o término do teste.",
        notice: referral.renewal_cancelled_by_user
          ? "Renovação cancelada por você"
          : "Renovação cancelada",
        message:
          "Não haverá renovação ao fim do teste. O cancelamento não encerra antecipadamente seus benefícios.",
        action: null,
      };
    case "review":
      return {
        title: "Ativação não concluída",
        description: "Seu teste grátis ainda não foi confirmado.",
        notice: "Precisamos conferir sua solicitação",
        message:
          "Não foi possível confirmar a ativação. Este aviso não confirma uma cobrança. Não inicie outra assinatura; se a situação persistir, contate o suporte.",
        action: { label: "Conferir solicitação", href: "/app/profissional/assinatura/pagamento" },
      };
    case "processing":
      return {
        title: "Ativando seu teste grátis",
        description: "Estamos confirmando a ativação do período de teste.",
        notice: "Ativação em processamento",
        message: "As datas serão exibidas após a confirmação. Não inicie outra assinatura.",
        action: { label: "Conferir solicitação", href: "/app/profissional/assinatura/pagamento" },
      };
    default: {
      const next =
        referral.state === "address"
          ? {
              label: "Concluir endereço de faturamento",
              href: "/app/profissional/assinatura/endereco",
            }
          : referral.state === "whatsapp"
            ? { label: "Confirmar WhatsApp", href: "/app/profissional/whatsapp/verificar" }
            : referral.state === "registry"
              ? { label: "Verificar registro profissional", href: "/app/profissional/cfp" }
              : { label: "Continuar solicitação", href: "/app/profissional/assinatura/pagamento" };
      return {
        title: "Teste grátis solicitado",
        description: "Conclua seu cadastro para continuar a ativação.",
        notice: "Os 30 dias ainda não começaram",
        message: next.label,
        action: next,
      };
    }
  }
};
