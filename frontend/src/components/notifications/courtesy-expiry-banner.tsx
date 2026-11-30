"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import keys from "@/api/cache/keys";
import type { CourtesyExpiryNotice } from "@/api/generator/types/billing";
import { getPsychologistBillingCurrent } from "@/api/req/psychologist-billing";
import { Button } from "@/registry/new-york-v4/ui/button";
import { normalizeSafeInternalRedirect } from "@/utils/safe-redirect";

export const CourtesyExpiryBannerView = ({ notice }: { notice: CourtesyExpiryNotice }) => (
  <aside
    aria-label="Aviso sobre sua cortesia"
    className="mb-5 flex flex-wrap items-start gap-3 rounded-[var(--lectum-card-radius)] border border-primary/20 bg-primary-soft p-4 text-foreground"
  >
    <CalendarClock aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
    <div className="min-w-0 flex-1 basis-48">
      <p className="text-sm font-bold leading-5">{notice.title}</p>
      <p className="mt-1 text-sm leading-6 text-muted">{notice.body}</p>
      <Button
        asChild
        className="mt-3 h-auto min-h-10 max-w-full whitespace-normal text-sm"
        variant="outline"
      >
        <Link href={normalizeSafeInternalRedirect(notice.href) || "/app/profissional/assinatura"}>
          {notice.action}
        </Link>
      </Button>
    </div>
  </aside>
);

export function CourtesyExpiryBanner({ enabled }: { enabled: boolean }) {
  const query = useQuery({
    queryKey: keys.psychologistBilling.current(),
    queryFn: getPsychologistBillingCurrent,
    enabled,
    staleTime: 60_000,
    refetchInterval: enabled ? 60_000 : false,
    retry: false,
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [enabled]);
  const notice = query.data?.courtesy_notice;
  if (
    !enabled ||
    query.isError ||
    !notice ||
    !Number.isFinite(Date.parse(notice.expires_at)) ||
    Date.parse(notice.expires_at) <= now
  )
    return null;
  return <CourtesyExpiryBannerView notice={notice} />;
}
