"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import keys from "@/api/cache/keys";
import { getPsychologistBillingCurrent } from "@/api/req/psychologist-billing";
import { cancelStripeReferralCheckout } from "@/api/req/psychologist-billing/stripe";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PSYCHOLOGIST_ONBOARDING_PATHS } from "@/utils/psychologist-onboarding";

export function PendingReferralAction({
  operationId,
  canCancel,
}: {
  operationId: string;
  canCancel: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const client = useQueryClient();
  const current = useQuery({
    queryKey: keys.psychologistBilling.current(),
    queryFn: getPsychologistBillingCurrent,
    retry: false,
  });
  const cancel = useMutation({
    mutationFn: () => cancelStripeReferralCheckout(operationId),
    onSuccess: async () => {
      toast.success("Cadastro de assinatura encerrado");
      await client.invalidateQueries({ queryKey: keys.psychologistBilling.stripeConfig(false) });
      await client.invalidateQueries({ queryKey: keys.psychologistBilling.current() });
      await client.invalidateQueries({ queryKey: keys.psychologistBilling.subscription() });
    },
    retry: false,
  });
  const href = current.data?.billing_address_complete
    ? PSYCHOLOGIST_ONBOARDING_PATHS.cfp
    : PSYCHOLOGIST_ONBOARDING_PATHS.billingAddress;
  return (
    <InlineAlert title="Cadastro de assinatura pendente" variant="info">
      <div className="grid gap-3">
        <p>
          Seu cartão foi confirmado, sem cobrança. Conclua o cadastro e a validação profissional
          para iniciar os 30 dias grátis.
        </p>
        {current.data?.referral_registration_pending && !cancel.isPending ? (
          <Button asChild>
            <Link href={href}>Continuar cadastro</Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled={cancel.isPending}
            onClick={() => void current.refetch()}
          >
            Verificar status
          </Button>
        )}
        {canCancel && !confirming ? (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            Encerrar cadastro de assinatura
          </Button>
        ) : canCancel ? (
          <>
            <p>
              Deseja encerrar esta tentativa? O período grátis não será iniciado. Seu perfil e o
              histórico serão preservados.
            </p>
            <Button
              variant="outline"
              disabled={cancel.isPending}
              onClick={() => setConfirming(false)}
            >
              Manter cadastro
            </Button>
            <Button
              variant="destructive"
              disabled={cancel.isPending}
              onClick={() => cancel.mutate()}
            >
              {cancel.isPending ? "Encerrando..." : "Confirmar encerramento"}
            </Button>
          </>
        ) : null}
        {cancel.isError ? (
          <p className="text-danger" role="alert">
            Não foi possível encerrar. A operação pode estar em processamento. Verifique o status e
            tente novamente.
          </p>
        ) : null}
      </div>
    </InlineAlert>
  );
}
