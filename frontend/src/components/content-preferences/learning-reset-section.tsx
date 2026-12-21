"use client";

import { RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { Button, buttonVariants } from "@/registry/new-york-v4/ui/button";
import { learningResetIdentity, resetPersonalLearning } from "./reset-learning";
import { useLearningGeneration } from "./use-learning-generation";

export function LearningResetSection() {
  const generation = useLearningGeneration();
  const available = generation !== "loading" && Boolean(learningResetIdentity());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const locked = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const title = useId();
  const reset = async () => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(false);
    try {
      await resetPersonalLearning();
      setOpen(false);
      toast.success("Aprendizado de navegação reiniciado.");
    } catch {
      setError(true);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-sm leading-relaxed text-muted">
        Limpe os interesses aprendidos com sua navegação. Seus temas escolhidos e conteúdos
        ocultados serão mantidos.
      </p>
      <button
        ref={button}
        type="button"
        className={buttonVariants({ variant: "outline", className: "mt-4" })}
        disabled={!available}
        onClick={() => {
          setError(false);
          setOpen(true);
        }}
      >
        <RotateCcw className="h-4 w-4" aria-hidden />
        Limpar histórico
      </button>
      {!available && generation !== "loading" ? (
        <p className="mt-2 text-sm text-muted">
          Não há histórico disponível para limpar neste navegador.
        </p>
      ) : null}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!busy}
        dismissOnBackdrop={false}
        labelledBy={title}
        initialFocusRef={heading}
        returnFocusRef={button}
        className="p-4"
      >
        <section className="max-h-[calc(100dvh-32px)] w-full max-w-[460px] overflow-y-auto rounded-[var(--lectum-auth-radius)] border border-border bg-surface p-5 text-foreground shadow-[var(--lectum-shadow)] sm:p-7">
          <h2
            id={title}
            ref={heading}
            tabIndex={-1}
            className="mb-4 text-xl font-extrabold outline-none"
          >
            Limpar histórico?
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Os interesses aprendidos com a navegação serão apagados. Os temas escolhidos e
            profissionais ocultados serão mantidos.
          </p>
          <p role={error ? "alert" : undefined} className="mt-2 min-h-6 text-sm text-danger">
            {error ? "Não foi possível limpar. Tente novamente." : ""}
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={busy} onClick={() => void reset()}>
              {busy ? "Limpando..." : "Limpar histórico"}
            </Button>
          </div>
        </section>
      </Modal>
    </>
  );
}
