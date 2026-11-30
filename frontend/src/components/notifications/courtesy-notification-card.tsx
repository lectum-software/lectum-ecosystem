import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { normalizeSafeInternalRedirect } from "@/utils/safe-redirect";

export function CourtesyNotificationCard({
  title,
  body,
  href,
  read,
  time,
  onRead,
}: {
  title: string;
  body: string;
  href?: string | null;
  read: boolean;
  time: string;
  onRead?: () => void;
}) {
  return (
    <Link
      href={normalizeSafeInternalRedirect(href) || "/app/profissional/assinatura"}
      onClick={onRead}
      className="group flex w-full items-start gap-4 rounded-3xl border border-transparent px-3 py-3 text-left transition hover:bg-surface-muted/70"
    >
      <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
        <CalendarClock className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 border-b border-border/70 pb-4">
        <span className="flex items-start justify-between gap-3">
          <span className="block text-[15px] font-normal leading-5 text-foreground">{title}</span>
          {!read ? (
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary">
              <span className="sr-only">Não lida</span>
            </span>
          ) : null}
        </span>
        <span className="mt-1 block text-sm leading-6 text-muted">{body}</span>
        <span className="mt-1.5 block text-xs font-medium text-subtle">{time}</span>
      </span>
    </Link>
  );
}
