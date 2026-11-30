import { createHash } from "node:crypto";

export const COURTESY_NOTICE_KEY = "courtesy_expiring";
export const courtesyNoticesEnabled = () =>
  process.env.COURTESY_EXPIRY_NOTICES_ENABLED?.trim().toLowerCase() === "true";

export const courtesyDaysRemaining = (end: Date | null, now = new Date()) => {
  if (!end || !Number.isFinite(end.getTime())) return null;
  const days = Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
  return days >= 1 && days <= 7 ? days : null;
};

export const courtesyNoticeStage = (end: Date | null, now = new Date()) => {
  const days = courtesyDaysRemaining(end, now);
  return days === 7 || days === 3 || days === 1 ? days : null;
};

export const courtesyDeliveryId = (id: string, end: Date, stage: number, channel: string) =>
  `courtesy-${createHash("sha256")
    .update(JSON.stringify([id, end.toISOString(), stage, channel]))
    .digest("hex")}`;

export function buildCourtesyNotice(input: {
  end: Date;
  days: number;
  scheduled: boolean;
  amountCents: number | null;
}) {
  const date = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone: "America/Sao_Paulo",
  }).format(input.end);
  const amount =
    Number.isSafeInteger(input.amountCents) && Number(input.amountCents) > 0
      ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
          input.amountCents! / 100,
        )
      : null;
  const title = `Sua cortesia termina em ${input.days} ${input.days === 1 ? "dia" : "dias"}`;
  const body = input.scheduled
    ? `Sua cortesia termina em ${date}. ${amount ? `A cobrança mensal de ${amount} está cadastrada para após essa data.` : "Você já tem cobrança futura cadastrada. Confira o valor e as condições na sua assinatura."} Não é necessário cadastrar o cartão novamente.`
    : `Sua cortesia termina em ${date}. Cadastre um cartão para continuar com os benefícios do Plano Profissional após esse período.`;
  return {
    title,
    body,
    expires_at: input.end.toISOString(),
    days_remaining: input.days,
    scheduled: input.scheduled,
    action: input.scheduled ? "Ver minha assinatura" : "Cadastrar cartão",
    href: input.scheduled
      ? "/app/profissional/assinatura"
      : "/app/profissional/assinatura/pagamento?intent=courtesy-renewal",
  };
}
