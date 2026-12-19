"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock3, Gift, RefreshCw, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import keys from "@/api/cache/keys";
import { getSafeApiErrorMessage } from "@/api/errors";
import type { BillingReferralState } from "@/api/generator/types/billing";
import { cancelPsychologistBillingSubscription } from "@/api/req/psychologist-billing";
import { cancelStripeReferralCheckout } from "@/api/req/psychologist-billing/stripe";
import { AppPageHeader } from "@/components/ui/app-page-header";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import {
  canRefreshReferralStatus,
  isReferralIdentityBlocked,
  referralSubscriptionCopy,
} from "@/utils/referral-subscription";
import { formatDate, formatPrice } from "./billing-format";

export function ReferralSubscription({ referral }: { referral: BillingReferralState }) {
  const client = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const active = ["active", "active_no_renewal"].includes(referral.state);
  const identityBlocked = isReferralIdentityBlocked(referral);
  const copy = referralSubscriptionCopy(referral);
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: keys.psychologistBilling.current() });
    await client.invalidateQueries({ queryKey: keys.psychologistBilling.subscription() });
    await client.invalidateQueries({ queryKey: keys.psychologistBilling.stripeConfig(false) });
    await client.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === "auth_hydrate" || query.queryKey[0] === "professional-referrals",
    });
  };
  const cancel = useMutation({
    mutationFn: async () => {
      if (referral.can_cancel_renewal) {
        await cancelPsychologistBillingSubscription();
        return;
      }
      if (referral.cancel_operation_id) {
        await cancelStripeReferralCheckout(referral.cancel_operation_id);
        return;
      }
      throw new Error("Cancellation unavailable");
    },
    retry: false,
    onSuccess: async () => {
      setConfirming(false);
      toast.success(active ? "Renovação cancelada" : "Solicitação do teste grátis cancelada");
      await refresh();
    },
  });
  const details = [
    [
      "Período grátis",
      active
        ? `${formatDate(referral.trial_started_at)} a ${formatDate(referral.trial_ends_at)}`
        : "Não iniciado",
    ],
    [
      "Renovação",
      referral.state === "active_no_renewal"
        ? "Cancelada"
        : active
          ? "Programada"
          : "Ainda não ativada",
    ],
    ...(active
      ? [
          [
            "Próxima cobrança",
            referral.state === "active_no_renewal"
              ? "Não programada"
              : `${formatDate(referral.trial_ends_at)}${referral.amount_cents !== null ? ` · ${formatPrice(referral.amount_cents)} / mês` : " · valor a confirmar"}`,
          ],
        ]
      : []),
    ...(referral.indicator_name ? [["Indicador", referral.indicator_name]] : []),
    ...(referral.code ? [["Código utilizado", referral.code]] : []),
  ];
  return (
    <PrivateTemplate showHeader={false}>
      <section className="mx-auto grid w-full max-w-[430px] gap-5 md:max-w-3xl">
        <AppPageHeader
          backHref="/app/perfil"
          backLabel="Voltar ao perfil"
          title="Minha assinatura"
        />
        <article className="rounded-[var(--lectum-card-radius)] border border-border bg-surface px-5 py-6 shadow-[var(--lectum-shadow-soft)] md:px-7 md:py-7">
          <div className="grid justify-items-center text-center">
            <span className="grid h-[72px] w-[72px] place-items-center rounded-3xl bg-primary-soft text-primary">
              {active ? (
                <Gift className="h-8 w-8" aria-hidden />
              ) : identityBlocked ? (
                <XCircle className="h-8 w-8" aria-hidden />
              ) : (
                <Clock3 className="h-8 w-8" aria-hidden />
              )}
            </span>
            <p className="mt-5 text-xs font-bold uppercase text-primary">
              {active ? "Seu teste grátis" : "Sua solicitação"}
            </p>
            <h1 className="mt-2 text-2xl font-bold leading-tight text-foreground">{copy.title}</h1>
            <p className="mt-3 max-w-xl text-base leading-7 text-muted">{copy.description}</p>
          </div>
          <InlineAlert
            className="mt-6"
            title={copy.notice}
            variant={referral.state === "review" ? "warning" : "info"}
          >
            {copy.message}
          </InlineAlert>
          <dl className="mt-6 divide-y divide-border">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-4 py-4 text-sm leading-6"
              >
                <dt className="text-muted">{label}</dt>
                <dd className="min-w-0 break-words font-semibold text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 grid gap-3">
            {copy.action ? (
              <Button asChild className="min-h-11 h-auto whitespace-normal rounded-full py-3">
                <Link href={copy.action.href}>{copy.action.label}</Link>
              </Button>
            ) : null}
            {canRefreshReferralStatus(referral) ? (
              <Button
                variant="outline"
                disabled={refreshing || cancel.isPending}
                onClick={async () => {
                  setRefreshing(true);
                  try {
                    await refresh();
                  } finally {
                    setRefreshing(false);
                  }
                }}
                className="min-h-11 rounded-full"
              >
                <RefreshCw className="h-4 w-4" aria-hidden />
                {refreshing ? "Atualizando..." : "Atualizar situação"}
              </Button>
            ) : null}
            {(referral.can_cancel_renewal || referral.cancel_operation_id) && !confirming ? (
              <Button
                variant="outline"
                className="min-h-11 h-auto whitespace-normal rounded-full py-3 text-danger"
                onClick={() => setConfirming(true)}
              >
                <XCircle className="h-4 w-4 shrink-0" aria-hidden />
                {active
                  ? "Cancelar renovação"
                  : identityBlocked
                    ? "Cancelar solicitação"
                    : "Cancelar solicitação do teste grátis"}
              </Button>
            ) : null}
          </div>
          {confirming ? (
            <div className="mt-6 border-t border-border pt-5">
              <h2 className="text-base font-bold">
                {active ? "Cancelar renovação?" : "Cancelar solicitação?"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                {active
                  ? `Seus benefícios continuam até ${formatDate(referral.trial_ends_at)}. Não haverá renovação após essa data.`
                  : "O teste ainda não começou. Esta ação cancela a solicitação, sem excluir sua conta."}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Button
                  variant="outline"
                  disabled={cancel.isPending}
                  onClick={() => setConfirming(false)}
                >
                  Manter como está
                </Button>
                <Button
                  variant="destructive"
                  disabled={cancel.isPending}
                  onClick={() => cancel.mutate()}
                >
                  {cancel.isPending ? "Cancelando..." : "Confirmar cancelamento"}
                </Button>
              </div>
            </div>
          ) : null}
          {cancel.isError ? (
            <InlineAlert className="mt-4" title="Não foi possível cancelar" variant="error">
              {getSafeApiErrorMessage(
                cancel.error,
                "Confira a situação antes de tentar novamente.",
              )}
            </InlineAlert>
          ) : null}
        </article>
      </section>
    </PrivateTemplate>
  );
}
