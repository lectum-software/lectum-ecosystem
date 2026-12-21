"use client";

import { CircleMinus, EyeOff, Loader2, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useContentPreferenceActions } from "./use-content-preference-actions";

export type ContentPreferenceContext = {
  professionalId?: string;
  communityId?: string;
};

export function ContentPreferenceMenuItems({
  professionalId,
  communityId,
  onSelected,
  separated = true,
}: ContentPreferenceContext & { onSelected: () => void; separated?: boolean }) {
  const { ready, userId, save } = useContentPreferenceActions();
  const locked = useRef(false);
  const [pending, setPending] = useState<"professional" | "theme" | null>(null);
  const [failed, setFailed] = useState(false);
  const hide = async (kind: "professional" | "theme", id: string) => {
    if (locked.current) return;
    locked.current = true;
    setPending(kind);
    setFailed(false);
    try {
      await save(kind, id, true);
      toast.success("Preferência salva.", {
        action: {
          label: "Desfazer",
          onClick: () => {
            void save(kind, id, false).then(
              () => toast.success("Preferência restaurada."),
              () => toast.error("Não foi possível restaurar a preferência. Tente novamente."),
            );
          },
        },
      });
      onSelected();
    } catch {
      setFailed(true);
    } finally {
      locked.current = false;
      setPending(null);
    }
  };
  const showProfessional = professionalId && professionalId !== userId;
  if (!showProfessional && !communityId) return null;
  const classes =
    "flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold leading-5 text-foreground transition hover:bg-surface-muted disabled:opacity-60";
  return (
    <>
      {separated ? <hr className="my-1 border-t border-border" /> : null}
      {showProfessional ? (
        <button
          type="button"
          role="menuitem"
          className={classes}
          disabled={!ready || !!pending}
          onClick={(event) => {
            event.stopPropagation();
            void hide("professional", professionalId);
          }}
        >
          {pending === "professional" ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
          ) : (
            <EyeOff className="h-4 w-4 shrink-0" aria-hidden />
          )}
          <span>Não mostrar este profissional</span>
        </button>
      ) : null}
      {communityId ? (
        <button
          type="button"
          role="menuitem"
          className={classes}
          disabled={!ready || !!pending}
          onClick={(event) => {
            event.stopPropagation();
            void hide("theme", communityId);
          }}
        >
          {pending === "theme" ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
          ) : (
            <CircleMinus className="h-4 w-4 shrink-0" aria-hidden />
          )}
          <span>Não tenho interesse neste tema</span>
        </button>
      ) : null}
      {failed ? (
        <p role="alert" className="px-3 py-2 text-sm text-destructive">
          Não foi possível salvar. Tente novamente.
        </p>
      ) : null}
      <hr className="my-1 border-t border-border" />
      <Link
        role="menuitem"
        href="/app/perfil/preferencias-de-conteudo"
        onClick={onSelected}
        className={classes}
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden />
        <span>Preferências de conteúdo</span>
      </Link>
    </>
  );
}
