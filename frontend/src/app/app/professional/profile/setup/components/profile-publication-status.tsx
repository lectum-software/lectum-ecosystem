"use client";

import { ChevronDown, ChevronRight, Eye, TriangleAlert } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { Button } from "@/registry/new-york-v4/ui/button";
import type { getProfileChecklist } from "../modules/profile-checklist";
import { scrollToProfileSetupField } from "../modules/profile-setup-support";

export function ProfilePublicationStatus({
  checklist,
  published,
  active,
  onActivate,
  disabled,
  detailsRef,
  description,
  children,
}: {
  checklist: ReturnType<typeof getProfileChecklist>;
  published: boolean;
  active: boolean;
  onActivate: () => void;
  disabled: boolean;
  detailsRef: RefObject<HTMLDetailsElement | null>;
  description?: ReactNode;
  children?: ReactNode;
}) {
  if (published && active && checklist.required.length === 0) return null;
  const count = checklist.required.length;
  return (
    <section className="rounded-[var(--lectum-card-radius)] border border-danger/25 bg-danger/10 p-4 shadow-lectum-soft">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface/80 text-danger">
          <TriangleAlert className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-danger">
            {published && active
              ? "Alterações com pendências"
              : count
                ? "Perfil com informações obrigatórias pendentes"
                : "Perfil não visível para pacientes"}
          </p>
          <p className="mt-1 text-sm leading-6 text-foreground/80">
            {description ??
              (published && active
                ? "Seu perfil atual continua visível. Confira as pendências antes de salvar."
                : published
                  ? "A visibilidade está ativada. Confira as informações e a situação do cadastro para aparecer para pacientes."
                  : count
                    ? "Complete as informações pendentes para publicar seu perfil."
                    : "Seu perfil está oculto. Ative a visibilidade para voltar a aparecer para pacientes.")}
          </p>
        </div>
        {!published && count === 0 ? (
          <Button
            className="w-full sm:w-auto"
            type="button"
            onClick={onActivate}
            disabled={disabled}
          >
            <Eye className="h-4 w-4" aria-hidden />
            Ativar visibilidade
          </Button>
        ) : null}
      </div>
      {children}
      {count || checklist.recommended.length ? (
        <details className="group mt-4 border-t border-danger/20 pt-2" ref={detailsRef}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
            {count
              ? `Para publicar, ${count === 1 ? "falta 1 item" : `faltam ${count} itens`}`
              : "Itens obrigatórios e recomendados"}
            <ChevronDown
              className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          {(
            [
              ["Obrigatórios", checklist.required],
              ["Recomendados", checklist.recommended],
            ] as const
          ).map(([title, items]) =>
            items.length ? (
              <div className="mt-4" key={title}>
                <h3 className="text-xs font-bold text-muted">{title}</h3>
                <ul className="mt-2 divide-y divide-danger/15">
                  {items.map((item) => (
                    <li key={item.target}>
                      <button
                        className="flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left text-sm hover:text-primary"
                        type="button"
                        onClick={() => scrollToProfileSetupField(item.target)}
                      >
                        <span>{item.label}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
        </details>
      ) : null}
    </section>
  );
}
