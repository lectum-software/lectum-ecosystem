"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CreditCard, Gift, Loader2, Wallet, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { FormProvider, type SubmitHandler, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  useAdminPsychologistCancelSubscription,
  useAdminPsychologistRevokeCourtesy,
} from "@/api/callers/psychologists";
import { resolveApiError } from "@/api/handle";
import type { AdminPsychologistBilling, AdminPsychologistDetail } from "@/api/req/psychologists";
import { InputController, TextareaController } from "@/components/controllers";
import { useAdminDialogLifecycle } from "@/hooks/use-admin-dialog-lifecycle";
import { cn } from "@/lib/utils";
import { Badge, CardShell, IconCircle } from "../../components/shared";
import { CARD, numberFormatter, SUBSCRIPTION_CANCEL_CONFIRMATION } from "../../support/config";
import { formatDate } from "../../support/date-period";
import {
  formatCrpRegion,
  formatCrpRegistrationNumber,
  formatGrantedByName,
  formatMoney,
  formatPaymentMethod,
  formatPlanPrice,
} from "../../support/formatters";
import type { SubscriptionCancelFormValues } from "../../support/schemas";
import { subscriptionCancelSchema } from "../../support/schemas";
import { FieldRow } from "../general/index";

export const BillingLoadingState = () => (
  <div className="grid gap-5 xl:grid-cols-2" data-psychologist-billing-loading="true">
    <div className={cn(CARD, "h-72 animate-pulse bg-surface-muted")} />
    <div className={cn(CARD, "h-72 animate-pulse bg-surface-muted")} />
    <div className={cn(CARD, "h-96 animate-pulse bg-surface-muted xl:col-span-2")} />
  </div>
);

export const isCurrentCourtesyPlan = (billing: AdminPsychologistBilling) =>
  billing.plan.is_courtesy || billing.plan.source === "admin_grant" || billing.courtesy.can_revoke;

export const isCurrentTrialPlan = (billing: AdminPsychologistBilling) =>
  billing.plan.access_status === "trial" || billing.plan.can_end_referral_trial === true;

export const isCurrentFreePlan = (billing: AdminPsychologistBilling) => {
  const planSlug = billing.plan.plan_slug?.trim().toLowerCase();
  const planName = billing.plan.plan_name?.trim().toLowerCase();

  return Boolean(
    billing.plan.id &&
      !billing.plan.is_courtesy &&
      !billing.courtesy.can_revoke &&
      !billing.plan.is_paid &&
      (planSlug === "gratuito" || planName === "plano gratuito" || billing.plan.price_cents === 0),
  );
};

export const CurrentPlanCard = ({
  billing,
  detail,
  id,
}: {
  billing: AdminPsychologistBilling;
  detail: AdminPsychologistDetail;
  id: string;
}) => {
  const plan = billing.plan;
  const isTrial = isCurrentTrialPlan(billing);
  const isCourtesy = isCurrentCourtesyPlan(billing);
  const planTitle = plan.referral_pending
    ? "Teste grátis: ativação pendente"
    : isTrial
      ? "Plano Profissional: Teste grátis"
      : isCourtesy
        ? "Plano de cortesia"
        : plan.plan_name || "Plano Gratuito";
  const planPrice = plan.referral_pending
    ? "Teste ainda não iniciado; sem cobrança inicial"
    : isTrial
      ? "Sem cobrança durante o teste grátis"
      : isCourtesy
        ? "R$ 0,00/mês"
        : formatPlanPrice(plan.price_cents, plan.interval);
  const planEndLabel = plan.referral_pending
    ? "Fim do teste grátis"
    : plan.can_end_referral_trial
      ? "Fim do período grátis"
      : isCourtesy
        ? "Fim"
        : "Próxima renovação";
  const hasSubscription = Boolean(plan.id);
  const planEndValue = plan.referral_pending
    ? "Ainda sem datas"
    : isCurrentFreePlan(billing)
      ? "Não se aplica"
      : formatDate(plan.current_period_end);
  const lifetimeValue = plan.lifetime_value_available
    ? formatMoney(plan.lifetime_value_cents ?? 0)
    : "Indisponível";

  return (
    <CardShell className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Plano atual</h2>
        </div>
        <IconCircle icon={Wallet} />
      </div>

      <div className="mt-5 rounded-[1.5rem] border border-primary/10 bg-primary-soft/60 p-4">
        <p className="text-lg font-black text-foreground">{planTitle}</p>
        {planPrice ? <p className="mt-1 text-sm font-bold text-muted">{planPrice}</p> : null}
      </div>

      <dl className="mt-5 divide-y divide-border text-sm">
        <FieldRow
          label="Início"
          value={
            plan.referral_pending
              ? "Teste ainda não iniciado"
              : formatDate(isTrial ? (plan.trial_started_at ?? plan.started_at) : plan.started_at)
          }
        />
        <FieldRow
          label="Tempo até assinatura"
          value={detail.general.subscription.time_to_first_paid_subscription.label}
        />
        <FieldRow label={planEndLabel} value={planEndValue} />
        {hasSubscription ? (
          <>
            <FieldRow
              label="Mensalidades"
              value={numberFormatter.format(plan.paid_installments_count)}
            />
            <FieldRow
              label="Lifetime Value (LTV)"
              value={
                plan.lifetime_value_available || !plan.lifetime_value_unavailable_reason ? (
                  lifetimeValue
                ) : (
                  <span className="flex flex-col gap-1">
                    <span>{lifetimeValue}</span>
                    <span className="text-xs font-bold text-subtle">
                      {plan.lifetime_value_unavailable_reason}
                    </span>
                  </span>
                )
              }
            />
          </>
        ) : null}
      </dl>

      {!isTrial && (plan.can_cancel || plan.can_terminate_immediately) ? (
        <SubscriptionCancelAction billing={billing} id={id} />
      ) : null}
    </CardShell>
  );
};

export const TrialManagementCard = ({
  billing,
  id,
}: {
  billing: AdminPsychologistBilling;
  id: string;
}) => (
  <CardShell className="p-5">
    <div className="flex items-start justify-between gap-4">
      <h2 className="text-xl font-bold text-foreground">Gerenciar teste grátis</h2>
      <IconCircle icon={Gift} />
    </div>
    <dl className="mt-5 divide-y divide-border text-sm">
      <FieldRow
        label="Início do teste"
        value={formatDate(billing.plan.trial_started_at ?? billing.plan.started_at)}
      />
      <FieldRow
        label="Fim do teste"
        value={formatDate(billing.plan.trial_ends_at ?? billing.plan.current_period_end)}
      />
    </dl>
    <p className="mt-4 text-sm text-foreground">
      Encerrar o teste grátis remove o benefício e impede cobranças futuras desta assinatura. A
      conta permanece no Plano Gratuito e poderá ser excluída depois.
    </p>
    {billing.plan.can_end_referral_trial ? (
      <SubscriptionCancelAction billing={billing} id={id} />
    ) : null}
  </CardShell>
);

export const SubscriptionCancelAction = ({
  billing,
  id,
}: {
  billing: AdminPsychologistBilling;
  id: string;
}) => {
  const [open, setOpen] = useState(false);
  const mutation = useAdminPsychologistCancelSubscription(id);
  const form = useForm<SubscriptionCancelFormValues>({
    defaultValues: {
      mode: "period_end",
      confirmation: "",
      reason: "",
    },
    mode: "onSubmit",
    resolver: zodResolver(subscriptionCancelSchema),
  });
  const plan = billing.plan;
  const mode = useWatch({ control: form.control, name: "mode" });
  const endReferralTrial = mode === "end_referral_trial";
  const immediate = mode === "immediate" || endReferralTrial;
  const confirmation = endReferralTrial
    ? "ENCERRAR PERIODO GRATIS"
    : immediate
      ? "ENCERRAR AGORA"
      : SUBSCRIPTION_CANCEL_CONFIRMATION;
  const planTitle = plan.plan_name || "Plano Profissional";
  const closeModal = () => {
    if (mutation.isPending) return;

    form.reset();
    setOpen(false);
  };
  const dialogRef = useAdminDialogLifecycle(closeModal, {
    closeEnabled: !mutation.isPending,
    enabled: open,
  });

  const onSubmit: SubmitHandler<SubscriptionCancelFormValues> = async (values) => {
    try {
      await mutation.mutateAsync({
        mode: values.mode,
        subscription_id: plan.id ?? undefined,
        confirmation: values.confirmation.trim().toUpperCase(),
        reason: values.reason.trim(),
      });
      toast.success(
        immediate
          ? "Benefícios encerrados imediatamente."
          : "Renovação cancelada. Benefícios mantidos até o fim do período pago.",
      );
      form.reset();
      setOpen(false);
    } catch (error) {
      toast.error(resolveApiError(error));
    }
  };

  const modal = open ? (
    <div
      aria-labelledby="subscription-cancel-title"
      aria-modal="true"
      className="admin-premium-pilot fixed inset-0 z-[80] flex min-h-dvh items-end justify-center overflow-y-auto bg-overlay p-3 backdrop-blur-[2px] sm:items-center sm:p-6"
      data-subscription-cancel-modal="true"
      ref={dialogRef}
      role="dialog"
      tabIndex={-1}
    >
      <div className="max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto rounded-[28px] border border-border bg-surface p-5 shadow-admin sm:max-w-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-danger">
              Confirmação forte
            </p>
            <h3 className="mt-1 text-xl font-bold text-foreground" id="subscription-cancel-title">
              {endReferralTrial
                ? "Encerrar período grátis"
                : immediate
                  ? "Encerrar benefícios agora"
                  : "Cancelar renovação"}
            </h3>
          </div>
          <button
            aria-label="Fechar"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-muted transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
            disabled={mutation.isPending}
            onClick={closeModal}
            type="button"
          >
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-danger/25 bg-danger/5 p-4 text-sm font-bold leading-6 text-danger">
          {endReferralTrial
            ? "Encerra imediatamente os 30 dias grátis da indicação e impede cobranças futuras desta assinatura. A conta permanece no Plano Gratuito. Não exclui a conta nem gera benefício para quem indicou."
            : immediate
              ? "Impede novas cobranças e encerra os benefícios imediatamente. Não realiza estorno nem apaga a aprovação do registro profissional."
              : "Impede novas cobranças e mantém os benefícios até o fim do período pago. Não realiza estorno."}
        </div>

        <dl className="mt-5 divide-y divide-border rounded-2xl border border-border bg-surface-muted px-4 text-sm">
          <FieldRow label="Plano" value={planTitle} />
          <FieldRow
            label="Status atual"
            value={isCurrentTrialPlan(billing) ? "Teste grátis" : plan.status || "Não informado"}
          />
          <FieldRow label="Gateway" value={plan.gateway_label || "Mercado Pago"} />
          <FieldRow
            label={isCurrentTrialPlan(billing) ? "Fim do teste grátis" : "Próxima renovação"}
            value={formatDate(plan.current_period_end)}
          />
        </dl>

        <FormProvider {...form}>
          <form className="mt-5 space-y-4" noValidate onSubmit={form.handleSubmit(onSubmit)}>
            <TextareaController<SubscriptionCancelFormValues>
              disabled={mutation.isPending}
              label="Motivo/observação interna"
              name="reason"
              placeholder="Registre por que o Admin está cancelando esta assinatura."
              required
              rows={3}
            />
            <InputController<SubscriptionCancelFormValues>
              autoComplete="off"
              disabled={mutation.isPending}
              label={["Digite ", confirmation, " para confirmar"].join("")}
              name="confirmation"
              placeholder={confirmation}
              required
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                className="inline-flex h-12 items-center justify-center rounded-control border border-border bg-surface px-4 text-sm font-black text-foreground transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
                disabled={mutation.isPending}
                onClick={closeModal}
                type="button"
              >
                Manter assinatura
              </button>
              <button
                className="inline-flex h-12 items-center justify-center gap-2 rounded-control bg-danger px-4 text-sm font-black text-primary-foreground transition hover:bg-danger/90 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted"
                disabled={mutation.isPending}
                type="submit"
              >
                {mutation.isPending ? (
                  <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                ) : (
                  <AlertTriangle aria-hidden className="h-4 w-4" />
                )}
                {endReferralTrial
                  ? "Encerrar período grátis"
                  : immediate
                    ? "Encerrar agora"
                    : "Confirmar cancelamento"}
              </button>
            </div>
          </form>
        </FormProvider>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div
        className={cn(
          "mt-5",
          !isCurrentTrialPlan(billing) && "rounded-3xl border border-danger/25 bg-danger/5 p-4",
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          {!isCurrentTrialPlan(billing) ? (
            <div className="w-full">
              <h3 className="text-sm font-black text-danger">Cancelar assinatura</h3>
              <p className="mt-1 text-sm font-bold leading-6 text-muted">
                Cancele a renovação ou encerre os benefícios imediatamente.
              </p>
            </div>
          ) : null}
          {plan.can_cancel && !isCurrentTrialPlan(billing) ? (
            <button
              className="inline-flex h-11 items-center justify-center gap-2 rounded-control border border-danger bg-surface px-4 text-sm font-black text-danger transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:border-border disabled:text-muted"
              disabled={mutation.isPending}
              onClick={() => {
                form.reset({ mode: "period_end", confirmation: "", reason: "" });
                setOpen(true);
              }}
              type="button"
            >
              <AlertTriangle aria-hidden className="h-4 w-4" />
              Cancelar renovação
            </button>
          ) : null}
          {plan.can_end_referral_trial || plan.can_terminate_immediately ? (
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-danger px-4 text-sm font-bold text-danger"
              disabled={mutation.isPending}
              onClick={() => {
                form.reset({
                  mode: plan.can_end_referral_trial ? "end_referral_trial" : "immediate",
                  confirmation: "",
                  reason: "",
                });
                setOpen(true);
              }}
              type="button"
            >
              <AlertTriangle aria-hidden className="h-4 w-4 shrink-0" />
              {plan.can_end_referral_trial ? "Encerrar período grátis" : "Encerrar agora"}
            </button>
          ) : null}
        </div>
      </div>

      {modal && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
};

export const ActiveCourtesyCard = ({
  billing,
  id,
}: {
  billing: AdminPsychologistBilling;
  id: string;
}) => {
  const revokeMutation = useAdminPsychologistRevokeCourtesy(id);
  const internalNote = billing.plan.grant_notes?.trim() || null;

  const onRevoke = async () => {
    const confirmed = window.confirm("Confirmar revogação da cortesia deste psicólogo?");
    if (!confirmed) return;

    try {
      await revokeMutation.mutateAsync();
      toast.success("Cortesia revogada com sucesso.");
    } catch (error) {
      toast.error(resolveApiError(error));
    }
  };

  return (
    <CardShell className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Cortesia ativa</h2>
          <p className="mt-1 text-sm text-muted">
            Dados usados para a concessão administrativa vigente.
          </p>
        </div>
        <IconCircle icon={Gift} />
      </div>

      <dl className="mt-5 divide-y divide-border text-sm">
        <FieldRow label="Regional CRP" value={formatCrpRegion(billing.courtesy.regional_crp)} />
        <FieldRow
          label="CRP"
          value={formatCrpRegistrationNumber(
            billing.courtesy.registration_number || billing.courtesy.crp,
          )}
        />
        <FieldRow
          label="Data inscrição CRP"
          value={formatDate(billing.courtesy.crp_registration_date)}
        />
        <FieldRow label="Concedida por" value={formatGrantedByName(billing.plan.granted_by)} />
        <FieldRow
          label="Nota interna"
          value={
            internalNote ? (
              <span className="whitespace-pre-line">{internalNote}</span>
            ) : (
              "Não informada"
            )
          }
        />
      </dl>

      <button
        className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control border border-danger bg-surface px-4 text-sm font-black text-danger transition hover:bg-danger/10 disabled:cursor-not-allowed disabled:border-border disabled:text-muted"
        disabled={!billing.courtesy.can_revoke || revokeMutation.isPending}
        onClick={() => void onRevoke()}
        type="button"
      >
        {revokeMutation.isPending ? (
          <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        ) : (
          <AlertTriangle aria-hidden className="h-4 w-4" />
        )}
        Revogar cortesia
      </button>
    </CardShell>
  );
};

export const PaymentMethodCard = ({ billing }: { billing: AdminPsychologistBilling }) => (
  <CardShell className="p-5">
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-foreground">Forma de pagamento</h2>
        <p className="mt-1 text-sm text-muted">Somente brand, final e validade quando existirem.</p>
      </div>
      <IconCircle icon={CreditCard} />
    </div>

    <div className="mt-5 rounded-[1.5rem] border border-border bg-surface-muted p-4">
      {billing.payment_method ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-lg font-black text-foreground">
              {formatPaymentMethod(billing.payment_method)}
            </p>
            <p className="mt-1 text-sm font-bold text-muted">Dados exibidos de forma mascarada.</p>
          </div>
          <Badge className="bg-success-soft text-success">Mascarado</Badge>
        </div>
      ) : (
        <p className="text-sm font-bold text-muted">
          Nenhuma forma de pagamento vinculada foi encontrada para exibição segura.
        </p>
      )}
    </div>

    <p className="mt-4 text-xs font-bold text-subtle">
      Credenciais de pagamento e dados sensíveis do cartão não são exibidos.
    </p>
  </CardShell>
);
