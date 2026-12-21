"use client";

import { type RefObject, useId, useRef, useState } from "react";
import { z } from "zod";
import {
  CommunityThemesController,
  type CommunityThemesValues,
} from "@/components/controllers/community-themes";
import { Modal } from "@/components/ui/modal";
import { useFormList } from "@/hooks/form";
import { Button } from "@/registry/new-york-v4/ui/button";
import type { ThemeCommunity } from "./theme-selection-policy";

const fields: [] = [];
const schema = z.object({ communityIds: z.array(z.string().min(1)).max(500) });

export function ThemePreferenceEditor({
  open,
  communities,
  selectedIds,
  onSave,
  onClose,
  returnFocusRef,
}: {
  open: boolean;
  communities: readonly ThemeCommunity[];
  selectedIds: string[];
  onSave: (ids: string[]) => Promise<void>;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}) {
  const titleId = useId();
  const errorId = useId();
  const focus = useRef<HTMLHeadingElement>(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const { hook, Form, formProps } = useFormList<CommunityThemesValues>({
    fields,
    schema,
    defaultValues: {
      communityIds: selectedIds.filter((id) => communities.some((item) => item.id === id)),
    },
  });
  const save = async (values: CommunityThemesValues) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(false);
    try {
      await onSave(values.communityIds);
      onClose();
    } catch {
      setError(true);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!busy}
      dismissOnBackdrop={false}
      labelledBy={titleId}
      initialFocusRef={focus}
      returnFocusRef={returnFocusRef}
      className="p-4"
    >
      <section className="max-h-[calc(100dvh-32px)] w-full max-w-[460px] overflow-y-auto rounded-[var(--lectum-auth-radius)] border border-border bg-surface p-5 text-foreground shadow-[var(--lectum-shadow)] sm:p-7">
        <h2
          id={titleId}
          ref={focus}
          tabIndex={-1}
          className="mb-6 text-xl font-extrabold outline-none"
        >
          Temas de interesse
        </h2>
        <Form
          {...formProps}
          onSubmit={(event) => {
            void hook.handleSubmit(save)(event);
          }}
        >
          <CommunityThemesController
            control={hook.control}
            communities={communities}
            disabled={busy}
            errorId={errorId}
          />
          <p
            id={errorId}
            role={error ? "alert" : undefined}
            className="mt-2 min-h-6 text-sm text-danger"
          >
            {error ? "Não foi possível salvar. Tente novamente." : ""}
          </p>
          <div className="mt-4 flex justify-end gap-3">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </Form>
      </section>
    </Modal>
  );
}
