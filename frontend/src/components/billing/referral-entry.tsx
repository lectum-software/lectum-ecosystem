"use client";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import keys from "@/api/cache/keys";
import { getPsychologistBillingCurrent } from "@/api/req/psychologist-billing";
import { getReferralDashboard } from "@/api/req/psychologist-billing/referrals";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { ReferralGift } from "./referral-gift";

export function useReferralEntryAvailable() {
  const hasToken = useAuthTokenPresence();
  const user = useAppSelector((state) => state.user);
  const query = useQuery({
    queryKey: keys.psychologistBilling.current(),
    queryFn: getPsychologistBillingCurrent,
    enabled: hasToken && user?.role === "psicologo",
    retry: false,
  });
  return Boolean(
    hasToken && user?.role === "psicologo" && query.data?.referral_dashboard_available,
  );
}

export function ReferralEntry() {
  const available = useReferralEntryAvailable();
  const user = useAppSelector((state) => state.user);
  const overview = useQuery({
    queryKey: ["professional-referrals", user?.id, "overview"],
    queryFn: () => getReferralDashboard(1, "all"),
    enabled: available,
    staleTime: 15_000,
    retry: false,
  });
  const summary = overview.data?.summary;
  if (!available) return null;
  return (
    <Link
      href="/app/profissional/indicacoes"
      className="flex min-w-0 items-center gap-3 rounded-[var(--lectum-card-radius)] border border-border bg-surface px-5 py-4 shadow-[var(--lectum-shadow-soft)] transition hover:bg-primary-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
        <ReferralGift className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">Minhas Indicações</span>
        {summary ? (
          <span className="mt-1 block text-xs text-muted">
            {summary.available === 0 ? (
              "Ganhe meses grátis no Plano Profissional."
            ) : (
              <>
                {summary.pending} {summary.pending === 1 ? "pendente" : "pendentes"} ·{" "}
                {summary.available}{" "}
                {summary.available === 1 ? "mês disponível" : "meses disponíveis"}
              </>
            )}
          </span>
        ) : null}
      </span>
      <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden="true" />
    </Link>
  );
}
