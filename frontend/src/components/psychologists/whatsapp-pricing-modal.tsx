"use client";

import { X } from "lucide-react";
import { useId, useRef } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/registry/new-york-v4/ui/button";

export const WhatsAppPricingModal = ({
  open,
  busy,
  onClose,
  onConfirm,
  returnFocusRef,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
  returnFocusRef: React.RefObject<HTMLElement | null>;
}) => {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      initialFocusRef={titleRef}
      returnFocusRef={returnFocusRef}
      className="p-[16px]"
    >
      {open ? (
        <section className="relative w-full max-w-[384px] rounded-[28px] border border-border bg-surface px-[20px] py-[24px] text-foreground shadow-[var(--lectum-shadow)] sm:px-[24px]">
          <button
            type="button"
            aria-label="Fechar aviso"
            title="Fechar aviso"
            onClick={onClose}
            className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="grid h-[48px] w-[48px] place-items-center rounded-[16px] bg-primary-soft text-primary">
            {/* Google Material Symbols Outlined: paid (Apache-2.0), FILL 0 / wght 400 / opsz 24. */}
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 -960 960 960"
              fill="currentColor"
            >
              <path d="M444-200h70v-50q50-9 86-39t36-89q0-42-24-77t-96-61q-60-20-83-35t-23-41q0-26 18.5-41t53.5-15q32 0 50 15.5t26 38.5l64-26q-11-35-40.5-61T516-710v-50h-70v50q-50 11-78 44t-28 74q0 47 27.5 76t86.5 50q63 23 87.5 41t24.5 47q0 33-23.5 48.5T486-314q-33 0-58.5-20.5T390-396l-66 26q14 48 43.5 77.5T444-252v52Zm36 120q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z" />
            </svg>
          </span>
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="mt-[16px] pr-[8px] text-[20px] leading-[25px] font-extrabold outline-none"
          >
            Sobre valores
          </h2>
          <p className="mt-[12px] text-[14px] leading-[24px] text-muted">
            Publicar na Lectum é gratuito, já o acompanhamento psicológico é pago. Os valores e
            condições são combinados diretamente com o profissional.
          </p>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            className="mt-[24px] h-[48px] w-full whitespace-normal px-[16px] text-[14px] leading-[20px]"
          >
            Entendi, continuar para o WhatsApp
          </Button>
        </section>
      ) : null}
    </Modal>
  );
};
