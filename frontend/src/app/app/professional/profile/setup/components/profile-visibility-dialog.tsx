"use client";
import { Check, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import type {
  VisibilityPause,
  VisibilityPreferences,
} from "@/api/generator/types/visibility-pause";
import { InputController, TextareaController } from "@/components/controllers";
import { Modal } from "@/components/ui/modal";
import { useFormList } from "@/hooks/form";
import { Button } from "@/registry/new-york-v4/ui/button";

export const visibilityReasons = { full: "Agenda cheia", holiday: "Férias", other: "Outro motivo" };
const schema = z
  .object({
    reason: z.enum(["", "full", "holiday", "other"]).refine(Boolean),
    note: z.string().max(500),
    date: z.string(),
    mode: z.enum(["auto", "reminder"]),
  })
  .refine(
    (data) =>
      !data.date ||
      (/^\d{4}-\d{2}-\d{2}$/.test(data.date) &&
        data.date >
          new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date())),
    { path: ["date"], message: "Escolha uma data futura." },
  );
type Values = z.infer<typeof schema>;
export function ProfileVisibilityDialog({
  pause,
  busy,
  onClose,
  onSave,
}: {
  pause?: VisibilityPause | null;
  busy: boolean;
  onClose: () => void;
  onSave: (body: VisibilityPreferences) => void;
}) {
  const titleId = useId();
  const [initialPause] = useState(pause);
  const focus = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement>(null);
  const { hook, Form, formProps } = useFormList<Values>({
    schema,
    fields: [],
    defaultValues: {
      reason: (pause?.reason ?? "") as Values["reason"],
      note: pause?.note ?? "",
      date: pause?.returnDate ?? "",
      mode: pause?.mode === "auto" ? "auto" : "reminder",
    },
  });
  const reason = hook.watch("reason");
  const date = hook.watch("date");
  return (
    <Modal
      open
      onClose={onClose}
      initialFocusRef={focus}
      returnFocusRef={returnFocus}
      labelledBy={titleId}
      dismissible={!busy}
    >
      <section className="max-h-[calc(100dvh-2rem)] w-full max-w-[430px] overflow-y-auto rounded-[var(--lectum-card-radius)] border border-border bg-surface p-5 shadow-[var(--lectum-shadow)]">
        <p className="mb-3 flex items-center gap-2 text-sm text-success">
          <Check className="h-4 w-4" />
          Seu perfil já está oculto
        </p>
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-bold">
            {pause?.reason ? "Motivo e retorno" : "Quer contar o motivo?"}
          </h2>
          <button
            type="button"
            ref={focus}
            onClick={onClose}
            disabled={busy}
            aria-label="Fechar"
            title="Fechar"
            className="grid h-8 w-8 shrink-0 place-items-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted">
          É uma pausa? Podemos te lembrar de voltar para não perder novos contatos.
        </p>
        <Form
          {...formProps}
          className="mt-5 grid gap-4"
          onSubmit={hook.handleSubmit((values) => {
            if (!values.reason) return;
            onSave({
              pauseId: initialPause?.id ?? null,
              revision: initialPause?.revision ?? 0,
              reason: values.reason,
              note: values.note,
              returnDate: values.date || null,
              mode: values.mode,
            });
          })}
        >
          <fieldset disabled={busy}>
            <legend className="mb-2 text-sm font-bold">
              Motivo <span className="font-normal text-muted">(opcional)</span>
            </legend>
            {Object.entries(visibilityReasons).map(([value, label]) => (
              <label
                key={value}
                className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-border py-3 last:border-0"
              >
                <input
                  type="radio"
                  value={value}
                  {...hook.register("reason")}
                  className="h-[18px] w-[18px] accent-primary"
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          {reason === "other" ? (
            <TextareaController
              name="note"
              field="textarea"
              control={hook.control}
              label="Conte mais, se quiser (opcional)"
              disabled={busy}
            />
          ) : null}
          {reason ? (
            <InputController
              name="date"
              field="input"
              type="date"
              control={hook.control}
              label="Quando pretende voltar? (opcional)"
              disabled={busy}
            />
          ) : null}
          {reason && date ? (
            <fieldset disabled={busy}>
              <legend className="text-sm font-bold">O que fazer nessa data?</legend>
              {[
                [
                  "auto",
                  "Reativar automaticamente",
                  "Seu perfil volta a ficar visível na data de retorno.",
                ],
                [
                  "reminder",
                  "Apenas me lembrar",
                  "Enviaremos um lembrete e você decide se volta a ficar visível.",
                ],
              ].map(([value, label, helper]) => (
                <label key={value} className="flex gap-3 border-b border-border py-3 last:border-0">
                  <input
                    type="radio"
                    value={value}
                    {...hook.register("mode")}
                    className="mt-1 h-[18px] w-[18px] shrink-0 accent-primary"
                  />
                  <span>
                    <span className="font-semibold">{label}</span>
                    <span className="mt-1 block text-xs leading-5 text-muted">{helper}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : null}
          <Button type="submit" disabled={busy || !reason}>
            Salvar
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            Agora não
          </Button>
        </Form>
      </section>
    </Modal>
  );
}
