"use client";

import { useId, useRef, useState } from "react";
import { z } from "zod";
import {
  CommunityThemesController,
  type CommunityThemesValues,
} from "@/components/controllers/community-themes";
import { Modal } from "@/components/ui/modal";
import { useFormList } from "@/hooks/form";
import { Button } from "@/registry/new-york-v4/ui/button";
import {
  resolveThemeSelection,
  type ThemeCommunity,
  type ThemeSelection,
} from "./theme-selection-policy";

const schema = z.object({ communityIds: z.array(z.string().min(1)).min(1) });
const fields: [] = [];

export function ThemeSelectionModal({
  communities,
  loading = false,
  failed = false,
  onRetry,
  onConfirm,
  onSkip,
  onComplete,
}: {
  communities: readonly ThemeCommunity[];
  loading?: boolean;
  failed?: boolean;
  onRetry: () => void;
  // The owner persists first; only a successful response may close or navigate.
  onConfirm: (selection: ThemeSelection) => Promise<void>;
  onSkip: () => Promise<void>;
  onComplete: (destination: string | null) => void;
}) {
  const titleId = useId();
  const errorId = useId();
  const focusRef = useRef<HTMLHeadingElement>(null);
  const returnRef = useRef<HTMLElement>(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { hook, Form, formProps } = useFormList<CommunityThemesValues>({
    fields,
    schema,
    defaultValues: { communityIds: [] },
  });
  const ids = hook.watch("communityIds");
  const selection = resolveThemeSelection(ids, communities);
  const save = async (choice: ThemeSelection | null) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(null);
    try {
      if (choice) await onConfirm(choice);
      else await onSkip();
      onComplete(choice?.destination ?? null);
    } catch {
      setError("Não foi possível salvar sua escolha. Tente novamente.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        void save(null);
      }}
      dismissible={!busy}
      dismissOnBackdrop={false}
      labelledBy={titleId}
      initialFocusRef={focusRef}
      returnFocusRef={returnRef}
      className="p-4"
    >
      <section className="flex max-h-[calc(100dvh-32px)] w-full max-w-[460px] flex-col overflow-y-auto rounded-[var(--lectum-auth-radius)] border border-border bg-surface text-foreground shadow-[var(--lectum-shadow)]">
        <div className="flex shrink-0 justify-end px-5 pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void save(null);
            }}
            className="min-h-11 px-1 py-2 text-sm font-semibold text-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60"
          >
            Pular
          </button>
        </div>
        <div className="px-5 pt-2 pb-6 sm:px-7 sm:pb-7">
          <h2
            id={titleId}
            ref={focusRef}
            tabIndex={-1}
            className="text-2xl font-extrabold leading-8 outline-none"
          >
            Quais temas interessam a você?
          </h2>
          <p className="mt-3 mb-6 text-sm leading-[22px] text-muted">
            Escolha os temas que você gostaria de ver.
          </p>
          <Form
            {...formProps}
            onSubmit={(event) => {
              void hook.handleSubmit((values) => {
                const current = resolveThemeSelection(values.communityIds, communities);
                if (!current || loading || failed) {
                  setError("As comunidades mudaram. Confira sua seleção.");
                  return;
                }
                return save(current);
              })(event);
            }}
          >
            {loading ? (
              <p role="status" className="py-4 text-sm text-muted">
                Carregando comunidades...
              </p>
            ) : null}
            {failed && !loading ? (
              <div role="alert" className="text-sm text-muted">
                <p>Não foi possível carregar as comunidades.</p>
                <Button type="button" variant="outline" onClick={onRetry} className="mt-3">
                  Tentar novamente
                </Button>
              </div>
            ) : null}
            {!loading && !failed && !communities.length ? (
              <p role="status" className="py-4 text-sm text-muted">
                Nenhuma comunidade disponível no momento.
              </p>
            ) : null}
            {!loading && !failed ? (
              <CommunityThemesController
                control={hook.control}
                communities={communities}
                disabled={busy}
                errorId={errorId}
              />
            ) : null}
            <p id={errorId} role="alert" className="mt-2 min-h-5 text-xs leading-5 text-danger">
              {error}
            </p>
            <Button
              type="submit"
              disabled={busy || loading || failed || !selection}
              aria-busy={busy}
              className="mt-3 h-12 w-full whitespace-normal text-sm font-bold"
            >
              Continuar
            </Button>
          </Form>
        </div>
      </section>
    </Modal>
  );
}
