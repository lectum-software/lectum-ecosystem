"use client";

import { X } from "lucide-react";
import { type RefObject, useId, useRef } from "react";
import { Modal } from "@/components/ui/modal";
import { ReferralRulesContent } from "./referral-rules-content";

export const ReferralRulesModal = ({
  open,
  onClose,
  returnFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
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
    >
      {open ? (
        <section className="flex max-h-[calc(100dvh-3rem)] w-full max-w-2xl flex-col rounded-[var(--lectum-card-radius)] border border-border bg-surface shadow-[var(--lectum-shadow-soft)]">
          <header className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-6">
            <h2
              id={titleId}
              ref={titleRef}
              tabIndex={-1}
              className="text-xl font-bold outline-none"
            >
              Regras do programa de indicações
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar regras"
              title="Fechar regras"
              className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </header>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
            <ReferralRulesContent />
          </div>
        </section>
      ) : null}
    </Modal>
  );
};
