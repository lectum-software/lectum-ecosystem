"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Copy, Gift, Link2, Loader2, RefreshCw, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import keys from "@/api/cache/keys";
import { getPsychologistBillingCurrent } from "@/api/req/psychologist-billing";
import {
  getReferralDashboard,
  getReferralHistory,
  issueReferralCode,
  type ReferralFilter,
} from "@/api/req/psychologist-billing/referrals";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LoadingState } from "@/components/ui/loading-state";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { Button } from "@/registry/new-york-v4/ui/button";
import { PrivateTemplate } from "@/templates/private";
import { navigateBackWithFallback } from "@/utils/navigation-history";
import { referralIneligibilityCopy } from "./ineligibility-copy";

const statusLabels = {
  pending: "Aguardando validação",
  trial: "Período de participação",
  earned: "Benefício conquistado",
  closed: "Prazo encerrado",
};
const date = (value: string) =>
  new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const filters: { value: ReferralFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendentes" },
  { value: "earned", label: "Liberados" },
  { value: "closed", label: "Encerradas" },
];

export function ReferralDashboardLogic() {
  const router = useRouter();
  const user = useAppSelector((state) => state.user);
  const hasToken = useAuthTokenPresence();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ReferralFilter>("all");
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["professional-referrals", user?.id, "overview"],
    queryFn: () => getReferralDashboard(1, "all"),
    enabled: hasToken && user?.role === "psicologo",
    retry: false,
    staleTime: 15000,
  });
  const issue = useMutation({
    mutationFn: issueReferralCode,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["professional-referrals", user?.id] });
    },
    onError: () =>
      toast.error("Não foi possível gerar seu código. Confira sua assinatura e tente novamente."),
  });
  const data = query.data;
  const current = useQuery({
    queryKey: keys.psychologistBilling.current(),
    queryFn: getPsychologistBillingCurrent,
    enabled: hasToken && user?.role === "psicologo",
    retry: false,
  });
  const ineligibilityCopy = referralIneligibilityCopy(
    current.isSuccess ? (current.data.current ? [current.data.current] : []) : undefined,
  );
  const historyQuery = useQuery({
    queryKey: ["professional-referrals", user?.id, "history", page, filter],
    queryFn: () => getReferralHistory(page, filter),
    enabled: hasToken && user?.role === "psicologo" && Boolean(data),
    initialData: page === 1 && filter === "all" && data ? { history: data.history } : undefined,
    initialDataUpdatedAt: query.dataUpdatedAt,
    retry: false,
    staleTime: 15000,
  });
  const history = historyQuery.data?.history;
  const copy = async () => {
    if (!data?.eligible || !data.code) return;
    try {
      await navigator.clipboard.writeText(data.code);
      toast.success("Código copiado");
    } catch {
      toast.error("Não foi possível copiar. Tente novamente.");
    }
  };
  return (
    <PrivateTemplate>
      <section className="mx-auto w-full max-w-[1060px] space-y-5">
        <header className="relative flex min-h-14 items-center justify-center rounded-xl border border-border bg-surface px-14 py-3 shadow-sm">
          <button
            className="absolute left-3 flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary"
            type="button"
            onClick={() => navigateBackWithFallback(router, "/app/perfil")}
            aria-label="Voltar"
            title="Voltar"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
          <h1 className="text-center text-lg font-bold text-foreground">Indique e ganhe</h1>
        </header>
        {user?.role && user.role !== "psicologo" ? (
          <InlineAlert title="Área exclusiva para psicólogos">
            As indicações fazem parte do Plano Profissional.
          </InlineAlert>
        ) : query.isPending ? (
          <LoadingState />
        ) : query.isError ? (
          <InlineAlert title="Indicações indisponíveis" variant="warning">
            <p>Não foi possível carregar suas indicações agora.</p>
            <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>
              <RefreshCw className="size-4" /> Tentar novamente
            </Button>
          </InlineAlert>
        ) : data ? (
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <section className="grid gap-6 bg-[linear-gradient(135deg,var(--lectum-primary-soft)_0%,var(--lectum-surface)_55%)] px-5 py-6 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div className="space-y-3">
                <p className="text-xs font-bold text-primary">INDIQUE E GANHE</p>
                <h2 className="text-xl font-bold leading-snug">
                  Indique colegas.
                  <br />
                  Ganhe meses grátis.
                </h2>
                <p className="text-sm leading-6 text-foreground">
                  Você e seu colega psicólogo ganham 30 dias grátis no Plano Profissional. Cada
                  indicação sua é mais um mês grátis para você!
                </p>
                <button
                  type="button"
                  aria-controls="regras-do-programa"
                  onClick={() => {
                    const target = document.getElementById("regras-do-programa");
                    target?.focus({ preventScroll: true });
                    target?.scrollIntoView({
                      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                        ? "instant"
                        : "smooth",
                      block: "start",
                    });
                  }}
                  className="inline-block text-sm font-semibold text-primary underline underline-offset-4"
                >
                  Confira as regras do programa
                </button>
              </div>
              <div className="min-w-0">
                {data.verification_unavailable ? (
                  <InlineAlert title="Não foi possível verificar sua assinatura" variant="warning">
                    Tente novamente em instantes. Seu histórico continua disponível.
                  </InlineAlert>
                ) : !data.enabled ? (
                  <p className="text-sm text-muted">
                    Novas indicações estão temporariamente indisponíveis. Os benefícios já
                    registrados permanecem no histórico.
                  </p>
                ) : !data.eligible ? (
                  <p
                    className={`text-sm leading-6 ${ineligibilityCopy ? "text-danger" : "text-muted"}`}
                  >
                    {ineligibilityCopy ??
                      "Para enviar novos convites, é necessário ter uma assinatura mensal paga, em dia e com renovação ativa."}
                  </p>
                ) : data.code ? (
                  <div className="space-y-3">
                    <p className="text-sm text-muted">Seu código de indicação</p>
                    <div className="flex items-center justify-between gap-3">
                      <code className="min-w-0 break-all font-sans text-[25px] font-bold text-foreground">
                        {data.code}
                      </code>
                      <Button
                        variant="outline"
                        className="h-10 w-10 shrink-0 p-0"
                        title="Copiar código"
                        aria-label="Copiar código"
                        onClick={() => void copy()}
                      >
                        <Copy className="size-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button disabled={issue.isPending} onClick={() => issue.mutate()}>
                    {issue.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Link2 className="size-4" />
                    )}{" "}
                    Gerar meu convite
                  </Button>
                )}
              </div>
            </section>
            {data.summary ? (
              <dl className="mx-5 grid grid-cols-3 divide-x divide-border border-b border-border py-6">
                {[
                  ["Indicações pendentes", data.summary.pending],
                  ["Meses disponíveis", data.summary.available],
                  ["Meses utilizados", data.summary.used],
                ].map(([label, count]) => (
                  <div
                    key={label}
                    className="flex min-w-0 flex-col items-center gap-1.5 px-1.5 text-center"
                  >
                    <dt className="max-w-20 text-xs leading-5 text-muted">{label}</dt>
                    <dd
                      className={`-order-1 text-[26px] font-bold leading-9 tabular-nums ${label === "Meses disponíveis" ? "text-success" : "text-foreground"}`}
                    >
                      {count}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {data.summary && data.summary.available > 0 ? (
              <div className="mx-5 mt-5 flex gap-3 rounded-lg bg-primary-soft p-4 text-sm leading-6">
                <Gift className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                <p>
                  Seus meses ganhos serão aplicados automaticamente, sem novas cobranças pelos
                  períodos cobertos. A data aparece no histórico após a aplicação.
                </p>
              </div>
            ) : null}
            <section className="mx-5 space-y-4 py-5">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">Minhas indicações</h2>
                <p className="text-sm leading-6 text-foreground">
                  Acompanhe a liberação e o uso dos seus benefícios.
                </p>
              </div>
              <fieldset className="flex min-w-0 flex-nowrap gap-2 overflow-x-auto overscroll-x-contain pb-3 pt-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap">
                <legend className="sr-only">Filtrar indicações</legend>
                {filters.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={filter === option.value}
                    onClick={() => {
                      setFilter(option.value);
                      setPage(1);
                    }}
                    className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-3 py-2 text-xs font-semibold ${filter === option.value ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface-muted text-muted"}`}
                  >
                    {option.label}
                  </button>
                ))}
              </fieldset>
              <div aria-busy={historyQuery.isFetching} aria-live="polite" className="min-h-40">
                {historyQuery.isPending ? (
                  <LoadingState label="Carregando indicações" />
                ) : historyQuery.isError ? (
                  <InlineAlert title="Não foi possível atualizar a lista" variant="warning">
                    <Button variant="outline" onClick={() => void historyQuery.refetch()}>
                      <RefreshCw className="size-4" /> Tentar novamente
                    </Button>
                  </InlineAlert>
                ) : history?.items.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted">
                    <Users className="size-9 shrink-0 text-primary" aria-hidden="true" />
                    <p>
                      {filter !== "all"
                        ? "Nenhuma indicação neste filtro."
                        : page === 1
                          ? "Você ainda não tem indicações registradas."
                          : "Não há indicações nesta página."}
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {history?.items.map((item) => (
                      <li key={item.id} className="grid gap-2 py-4 md:grid-cols-2">
                        <div className="min-w-0 space-y-1">
                          <p className="break-words font-semibold">{item.name}</p>
                          {item.registered_at ? (
                            <p className="text-sm text-muted">
                              Indicação registrada em {date(item.registered_at)}
                            </p>
                          ) : null}
                        </div>
                        <div className="min-w-0 space-y-2 text-sm md:text-right">
                          <p
                            className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${item.status === "earned" ? "bg-success-soft text-success-strong" : item.status === "closed" ? "bg-surface-muted text-muted" : "bg-warning-soft text-warning"}`}
                          >
                            {statusLabels[item.status]}
                          </p>
                          {item.benefit === "earned" ? (
                            <p className="text-muted">
                              1 mês conquistado{item.earned_at ? ` em ${date(item.earned_at)}` : ""}
                            </p>
                          ) : null}
                          {item.benefit === "applied" && item.period_start && item.period_end ? (
                            <p className="text-muted">
                              Mês aplicado: {date(item.period_start)} a {date(item.period_end)}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {page > 1 || history?.has_more ? (
                <nav
                  aria-label="Páginas de indicações"
                  className="flex items-center justify-between gap-3 border-t border-border pt-4"
                >
                  <Button
                    variant="outline"
                    className="h-10 w-10 shrink-0 p-0"
                    title="Página anterior"
                    aria-label="Página anterior"
                    disabled={page === 1 || historyQuery.isFetching}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    <ArrowLeft className="size-4" />
                  </Button>
                  <span className="text-sm">Página {page}</span>
                  <Button
                    variant="outline"
                    className="h-10 w-10 shrink-0 p-0"
                    title="Próxima página"
                    aria-label="Próxima página"
                    disabled={!history?.has_more || historyQuery.isFetching}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    <ArrowRight className="size-4" />
                  </Button>
                </nav>
              ) : null}
            </section>
            <section className="mx-5 space-y-3 border-t border-border py-5">
              <h2
                id="regras-do-programa"
                tabIndex={-1}
                className="scroll-mt-24 text-lg font-semibold"
              >
                Regras do programa
              </h2>
              {[
                [
                  "Como o programa funciona?",
                  "Compartilhe seu código com um colega psicólogo. Ele usa o código ao contratar o Plano Profissional e ganha 30 dias grátis após concluir o cadastro e validar seu registro profissional.\n\nVocê ganha um mês grátis quando o período gratuito dele terminar e o primeiro pagamento for confirmado. Cada indicado que cumprir essas condições é mais um mês grátis para você!",
                ],
                [
                  "Posso acumular meses grátis?",
                  "Sim! Cada indicação qualificada gera um crédito de um mês, sem limite. Os créditos são aplicados automaticamente em ciclos mensais consecutivos, um por ciclo, sem sobreposição.",
                ],
                [
                  "Quando ganho meu mês grátis?",
                  "Após o colega indicado completar os 30 dias grátis e ter seu primeiro pagamento confirmado, até 60 dias após o fim do período gratuito. Até lá, a indicação fica pendente. Após esse prazo, ela é encerrada.",
                ],
                [
                  "Quando começa o período grátis do meu colega?",
                  "Após concluir o cadastro e ter o registro profissional validado pela Lectum.",
                ],
                [
                  "Quem posso indicar?",
                  "Psicólogos que nunca tiveram uma assinatura paga nem usaram esse benefício. Quem já tem uma conta gratuita pode usar o código ao fazer upgrade para o Plano Profissional.",
                ],
              ].map(([question, answer]) => (
                <details key={question} className="border-b border-border py-3">
                  <summary className="cursor-pointer text-sm font-semibold">{question}</summary>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-foreground">
                    {answer}
                  </p>
                </details>
              ))}
              <Link
                href="/indicacoes/regras"
                className="inline-block py-2 text-sm font-semibold text-primary underline underline-offset-4"
              >
                Ver regras completas do programa
              </Link>
            </section>
          </div>
        ) : null}
      </section>
    </PrivateTemplate>
  );
}
