import { isBillingAddressReady } from "@/modules/api/private/psychologist/billing/current/repositories/billing-address-ready";
import { referralProfessionalApproval } from "@/modules/billing/referrals/approval-policy";
import { referralCpfConflict } from "@/modules/billing/referrals/identity-conflict";
import { StripeBillingError } from "@/modules/billing/stripe/policy";
import { canCloseUnstartedReferral } from "@/modules/billing/stripe/referral-cancellation-policy";
import { cancelPendingReferralCheckout } from "@/modules/billing/stripe/referral-checkout-cancellation";
import type { IAdminPsychologistBillingShowDTO } from "../DTOs/IAdminPsychologistBillingDTO";
import {
  findReferralProfile as findProfile,
  loadReceivedReferral,
} from "../repositories/ReceivedReferralRepository";

export async function readReferral(id: string) {
  const data = await loadReceivedReferral(id);
  if (!data) return null;
  const { profile, registration, operation, code, owner, subscription, logs, address, actions } =
    data;
  const now = new Date();
  let professionalApproved = false;
  if (profile.cpf && profile.crp) {
    try {
      professionalApproved = Boolean(referralProfessionalApproval(profile, data.checks, now));
    } catch {
      /* Incomplete legacy identity cannot authorize activation. */
    }
  }
  const history: Array<{ id: string; at: Date; label: string; reason?: string | null }> = [];
  for (const action of actions)
    history.push({
      id: action.id,
      at: action.created_at,
      label:
        action.kind === "request_cancelled"
          ? "Solicitação do teste grátis cancelada pelo usuário antes do início"
          : "Renovação cancelada pelo usuário; teste mantido até o fim do período",
    });
  if (operation?.referral_selection)
    history.push({
      id: "selection",
      at: operation.referral_selection.accepted_at,
      label: "Código vinculado ao cadastro",
    });
  else if (registration)
    history.push({
      id: "registered",
      at: registration.registered_at,
      label: "Indicação registrada",
    });
  const started = registration?.trial_started_at;
  const ends = registration?.trial_ends_at;
  // Activating persists provisional dates before contacting the provider: these are not a confirmed trial.
  const confirmed =
    !!started &&
    !!ends &&
    registration?.state !== "activating" &&
    !!subscription?.gateway_subscription_id;
  if (confirmed && started)
    history.push({ id: "started", at: started, label: "Teste grátis iniciado" });
  if (registration?.credit)
    history.push({
      id: "credit",
      at: registration.credit.granted_at,
      label: "Primeiro pagamento confirmado; benefício do indicador liberado",
    });
  for (const log of logs)
    history.push({
      id: log.id,
      at: log.createdAt,
      reason: log.reason,
      label:
        log.action === "psychologist_referral_trial_ended"
          ? "Teste encerrado pelo admin durante o período grátis"
          : "Solicitação do teste grátis cancelada pelo admin antes do início",
    });
  const endedByAdmin = logs.some((log) => log.action === "psychologist_referral_trial_ended");
  const cancelledBefore = logs.some(
    (log) => log.action === "psychologist_referral_checkout_cancelled",
  );
  const userCancelledRequest = actions.some((action) => action.kind === "request_cancelled");
  const userCancelledRenewal = actions.some((action) => action.kind === "renewal_cancelled");
  const cancelledOperation = operation?.last_error_code === "referral_checkout_cancelled";
  const activeTrial =
    confirmed &&
    !!ends &&
    ends > now &&
    !endedByAdmin &&
    ["trial", "cancelled"].includes(registration?.state ?? "");
  let status = "Sem indicação recebida";
  let nextStep = "Não se aplica";
  if (registration || operation) {
    status = "Solicitação do teste grátis pendente";
    nextStep = !operation?.provider_payment_method_id
      ? "Confirmar cartão e aceite das regras"
      : !isBillingAddressReady(address)
        ? "Concluir endereço de faturamento"
        : !profile.whatsapp?.trim()
          ? "Confirmar WhatsApp"
          : profile.crp_status === "rejeitado"
            ? "Contatar o suporte sobre o registro reprovado"
            : !professionalApproved
              ? "Concluir a verificação do registro profissional"
              : "Aguardar ativação do teste grátis";
    if (registration?.state === "activating") {
      status = "Ativação do teste grátis em processamento";
      nextStep = "Aguardar confirmação da ativação";
    }
    if (operation?.state === "review_required") {
      status = "Situação da indicação em verificação";
      nextStep = "Conciliar a operação com o provedor";
      if (!confirmed && referralCpfConflict(profile.cpf, owner?.cpf ?? null)) {
        status = "Indicação não permitida: indicador e indicado possuem o mesmo CPF";
        nextStep = canCloseUnstartedReferral(operation, subscription, registration)
          ? "Cancelar a solicitação do teste grátis; autoindicação não é permitida"
          : "Conferir a operação financeira antes de cancelar; autoindicação não é permitida";
      }
    }
    if (
      cancelledBefore ||
      (!confirmed && (cancelledOperation || registration?.state === "cancelled"))
    ) {
      status = cancelledBefore
        ? "Solicitação cancelada pelo admin antes do início"
        : userCancelledRequest
          ? "Solicitação cancelada pelo usuário antes do início"
          : "Solicitação cancelada antes do início; responsável não registrado";
      nextStep = "Nenhuma pendência desta solicitação";
    }
    if (activeTrial) {
      status =
        subscription?.status === "cancelada"
          ? userCancelledRenewal
            ? "Teste grátis vigente; renovação cancelada pelo usuário"
            : "Teste grátis vigente; renovação cancelada, responsável não registrado"
          : "Teste grátis em andamento";
      nextStep = "Aguardar o término do teste grátis";
    } else if (confirmed && ends && ends <= now) {
      status =
        subscription?.status === "cancelada"
          ? userCancelledRenewal
            ? "Teste finalizado após cancelamento da renovação pelo usuário"
            : "Teste finalizado; renovação cancelada, responsável não registrado"
          : "Teste finalizado; primeiro pagamento não confirmado";
      nextStep =
        subscription?.status === "cancelada"
          ? "Nenhuma pendência do teste"
          : "Conferir a primeira cobrança";
      if (!endedByAdmin)
        history.push({ id: "expired", at: ends, label: "Período de teste grátis finalizado" });
    }
    if (registration?.state === "expired") {
      status =
        registration.qualification_ends_at && registration.qualification_ends_at <= now
          ? "Prazo de qualificação encerrado"
          : "Teste grátis encerrado; responsável não registrado";
      nextStep = "Nenhuma pendência da indicação";
    }
    if (registration?.state === "rejected") {
      status = "Indicação não aprovada";
      nextStep = "Conferir a elegibilidade com o suporte";
    }
    if (endedByAdmin) {
      status = "Teste encerrado pelo admin durante o período grátis";
      nextStep = "Nenhuma pendência do teste";
    }
    if (registration?.credit) {
      status = "Indicação qualificada";
      nextStep = "Nenhuma pendência da indicação";
    }
  }
  history.sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id));
  return {
    status,
    next_step: nextStep,
    indicator_name: owner
      ? [owner.professional_first_name, owner.professional_last_name].filter(Boolean).join(" ") ||
        owner.user.name
      : null,
    code: code?.code ?? operation?.referral_selection?.code ?? null,
    trial_started_at: confirmed ? (started ?? null) : null,
    trial_ends_at: confirmed ? (ends ?? null) : null,
    reward: registration?.credit ? "Liberado" : "Não liberado",
    history,
    cancel_operation_id:
      operation && canCloseUnstartedReferral(operation, subscription, registration)
        ? operation.id
        : null,
  };
}

export async function cancelReferralRequest(
  data: IAdminPsychologistBillingShowDTO & {
    b: { operation_id: string; confirmation: string; reason: string };
  },
) {
  try {
    const adminId = (data.admin ?? data.auth)?.id;
    if (!adminId) return { status: 403, success: false, error: "Acesso não autorizado." };
    if (
      data.b.confirmation.trim().toUpperCase() !== "CANCELAR TESTE GRATIS" ||
      data.b.reason.trim().length < 10
    )
      return {
        status: 400,
        success: false,
        error: "Informe o motivo e confirme CANCELAR TESTE GRATIS.",
      };
    const profile = await findProfile(data.p.id);
    if (!profile) return { status: 404, success: false, error: "Conta não encontrada." };
    await cancelPendingReferralCheckout(profile.user_id, data.b.operation_id, undefined, {
      adminId,
      reason: data.b.reason.trim(),
    });
    return { status: 200, success: true, data: { cancelled: true } };
  } catch (err) {
    if (!(err instanceof StripeBillingError)) throw err;
    return {
      status: 409,
      success: false,
      error:
        "Não foi possível cancelar a solicitação. Atualize a situação da indicação e confira se há uma ativação ou operação financeira em andamento.",
    };
  }
}
