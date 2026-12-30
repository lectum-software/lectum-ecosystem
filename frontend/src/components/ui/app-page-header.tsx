import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AppPageHeaderProps = {
  backHref?: string;
  backLabel?: string;
  onBack?: () => void;
  className?: string;
  rightActionHref?: string;
  onRightAction?: () => void;
  rightActionIcon?: ReactNode;
  rightActionLabel?: string;
  title: string;
};

export const AppPageHeader = ({
  backHref = "/app/perfil",
  backLabel = "Voltar",
  onBack,
  className,
  rightActionHref,
  onRightAction,
  rightActionIcon,
  rightActionLabel,
  title,
}: AppPageHeaderProps) => (
  <header
    className={cn(
      "grid h-14 grid-cols-[44px_1fr_44px] items-center rounded-[var(--lectum-card-radius)] border border-border bg-surface px-2 shadow-[var(--lectum-shadow-soft)]",
      className,
    )}
  >
    {onBack ? (
      <button
        aria-label={backLabel}
        className="grid h-10 w-10 place-items-center justify-self-start rounded-full bg-primary-soft text-primary transition hover:bg-primary-soft/80"
        onClick={onBack}
        type="button"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </button>
    ) : (
      <Link
        aria-label={backLabel}
        className="grid h-10 w-10 place-items-center justify-self-start rounded-full bg-primary-soft text-primary transition hover:bg-primary-soft/80"
        href={backHref}
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </Link>
    )}
    <h1 className="min-w-0 text-center text-base font-extrabold tracking-[-0.02em] text-foreground">
      {title}
    </h1>
    {onRightAction && rightActionLabel && rightActionIcon ? (
      <button
        aria-label={rightActionLabel}
        title={rightActionLabel}
        className="grid h-11 w-11 place-items-center justify-self-end rounded-full bg-primary-soft text-primary transition hover:bg-primary-soft/80"
        onClick={onRightAction}
        type="button"
      >
        {rightActionIcon}
      </button>
    ) : rightActionHref && rightActionLabel && rightActionIcon ? (
      <Link
        aria-label={rightActionLabel}
        className="grid h-10 w-10 place-items-center justify-self-end rounded-full bg-primary-soft text-primary transition hover:bg-primary-soft/80"
        href={rightActionHref}
      >
        {rightActionIcon}
      </Link>
    ) : (
      <span aria-hidden />
    )}
  </header>
);
