"use client";
import { type ReactNode, useId, useRef } from "react";
import { Modal } from "@/components/ui/modal";
import { Button, buttonVariants } from "@/registry/new-york-v4/ui/button";

export function ProfileActionDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
  disabled = false,
  secondary,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  disabled?: boolean;
  secondary?: ReactNode;
}) {
  const focus = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const returnFocus = useRef<HTMLElement>(null);
  return (
    <Modal
      open={open}
      onClose={onClose}
      initialFocusRef={focus}
      returnFocusRef={returnFocus}
      labelledBy={titleId}
      dismissible={!disabled}
    >
      <section className="w-full max-w-[430px] rounded-[var(--lectum-card-radius)] border border-border bg-surface p-5 shadow-[var(--lectum-shadow)]">
        <h2 id={titleId} className="text-lg font-bold">
          {title}
        </h2>
        <div className="mt-3 text-sm leading-6 text-muted">{children}</div>
        <div className="mt-5 flex flex-col gap-3">
          <Button type="button" onClick={onConfirm} disabled={disabled}>
            {confirmLabel}
          </Button>
          {secondary}
          <button
            ref={focus}
            className={buttonVariants({ variant: "outline" })}
            type="button"
            onClick={onClose}
            disabled={disabled}
          >
            Continuar editando
          </button>
        </div>
      </section>
    </Modal>
  );
}
