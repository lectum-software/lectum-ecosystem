"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Gift, Loader2, X } from "lucide-react";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import {
  useCancelReceivedReferral,
  useReceivedReferral,
} from "@/api/callers/psychologists/referral";
import { resolveApiError } from "@/api/handle";
import type { AdminPsychologistBilling } from "@/api/req/psychologists";
import { InputController, TextareaController } from "@/components/controllers";
import { CardShell, ErrorState, IconCircle } from "../../components/shared";
import { FieldRow } from "../general/index";
import { SubscriptionCancelAction } from "./cards";

const timestamp = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value));
const schema = z.object({
  reason: z.string().trim().min(10, "Informe um motivo com pelo menos 10 caracteres.").max(500),
  confirmation: z
    .string()
    .trim()
    .refine(
      (value) => value.toUpperCase() === "CANCELAR TESTE GRATIS",
      "Digite CANCELAR TESTE GRATIS.",
    ),
});
type Values = z.infer<typeof schema>;

function CancelRequest({ id, operationId }: { id: string; operationId: string }) {
  const [open, setOpen] = useState(false);
  const mutation = useCancelReceivedReferral(id);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { reason: "", confirmation: "" },
  });
  return (
    <div className="mt-5 border-t border-border pt-5">
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 rounded-control border border-danger px-4 py-2 text-sm font-bold text-danger"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        disabled={mutation.isPending}
      >
        <X aria-hidden className="h-4 w-4 shrink-0" />
        Cancelar solicitação do teste grátis
      </button>
      {open ? (
        <FormProvider {...form}>
          <form
            className="mt-4 space-y-4"
            noValidate
            onSubmit={form.handleSubmit(async (values) => {
              try {
                await mutation.mutateAsync({ ...values, operation_id: operationId });
                toast.success("Solicitação cancelada antes do início. A conta foi mantida.");
                setOpen(false);
                form.reset();
              } catch (error) {
                toast.error(resolveApiError(error));
              }
            })}
          >
            <p className="text-sm text-muted">
              Cancela a solicitação antes do início dos 30 dias. Não exclui a conta nem cancela uma
              assinatura paga.
            </p>
            <TextareaController<Values>
              name="reason"
              label="Motivo/observação interna"
              required
              disabled={mutation.isPending}
              rows={3}
            />
            <InputController<Values>
              name="confirmation"
              label="Digite CANCELAR TESTE GRATIS para confirmar"
              autoComplete="off"
              required
              disabled={mutation.isPending}
            />
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex min-h-11 items-center gap-2 rounded-control bg-danger px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60"
            >
              {mutation.isPending ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : null}
              Confirmar cancelamento
            </button>
          </form>
        </FormProvider>
      ) : null}
    </div>
  );
}

export function ReceivedReferralCard({
  id,
  billing,
}: {
  id: string;
  billing: AdminPsychologistBilling;
}) {
  const query = useReceivedReferral(id);
  const data = query.data;
  return (
    <CardShell className="min-w-0 self-start p-5">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-xl font-bold text-foreground">Indicação recebida</h2>
        <IconCircle icon={Gift} />
      </div>
      {query.isPending ? (
        <p role="status" className="mt-5 text-sm text-muted">
          Consultando indicação...
        </p>
      ) : query.isError ? (
        <div className="mt-5">
          <ErrorState
            message="Não foi possível consultar a indicação."
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : data ? (
        <>
          <p className="mt-5 border-l-2 border-primary bg-primary-soft p-4 text-sm font-bold text-foreground">
            {data.status}
          </p>
          <dl className="mt-5 divide-y divide-border text-sm [&_dd]:break-words">
            <FieldRow
              label="Indicador"
              value={data.indicator_name || (data.code ? "Nome indisponível" : "Não se aplica")}
            />
            <FieldRow label="Código utilizado" value={data.code || "Nenhum código vinculado"} />
            <FieldRow
              label="Período grátis"
              value={
                data.trial_started_at && data.trial_ends_at
                  ? `${timestamp(data.trial_started_at)} até ${timestamp(data.trial_ends_at)}`
                  : "Não iniciado"
              }
            />
            <FieldRow label="Benefício do indicador" value={data.reward} />
            <FieldRow label="Próxima etapa" value={data.next_step} />
          </dl>
          {data.cancel_operation_id ? (
            <CancelRequest id={id} operationId={data.cancel_operation_id} />
          ) : null}
          {billing.plan.can_end_referral_trial ? (
            <SubscriptionCancelAction id={id} billing={billing} />
          ) : null}
          <details className="group mt-5 border-t border-border">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-primary">
              Histórico da indicação
              <ChevronDown aria-hidden className="h-4 w-4 shrink-0 group-open:rotate-180" />
            </summary>
            <ol className="divide-y divide-border">
              {data.history.map((event) => (
                <li key={event.id} className="py-4 text-sm">
                  <time dateTime={event.at} className="text-xs text-muted">
                    {timestamp(event.at)} (Brasília)
                  </time>
                  <p className="mt-1 text-foreground">{event.label}</p>
                  {event.reason ? (
                    <p className="mt-1 whitespace-pre-wrap break-words text-muted">
                      Motivo: {event.reason}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
            {!data.history.length ? (
              <p className="py-4 text-sm text-muted">Nenhum evento de indicação registrado.</p>
            ) : null}
          </details>
        </>
      ) : null}
    </CardShell>
  );
}
