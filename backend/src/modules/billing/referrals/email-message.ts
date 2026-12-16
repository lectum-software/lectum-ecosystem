import type { MessageProps } from "@/modules/api/config/nodemailer/types";
import { resolvePublicWebUrl } from "@/utils/public-origin";

export type ReferralEmailEvent =
  | { kind: "registered" }
  | { kind: "earned" }
  | { kind: "used"; periodStart: Date; periodEnd: Date }
  | { kind: "first_charge_reminder"; chargeAt: Date; amountCents: number; currency: "BRL" };

const date = (value: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);
const validDate = (value: Date) => value instanceof Date && Number.isFinite(value.getTime());

export function referralNotificationContent(event: ReferralEmailEvent) {
  let title: string;
  let body: string;
  switch (event.kind) {
    case "registered":
      title = "Sua indicação foi registrada!";
      body =
        "Sua indicação foi registrada! Seu mês grátis será liberado quando o profissional indicado cumprir todas as condições do programa.";
      break;
    case "earned":
      title = "Você ganhou um mês grátis na Lectum!";
      body =
        "Sua indicação cumpriu as condições do programa. Um mês grátis foi liberado para sua assinatura. Acompanhe a aplicação do benefício nas suas indicações.";
      break;
    case "used":
      if (
        !validDate(event.periodStart) ||
        !validDate(event.periodEnd) ||
        event.periodEnd <= event.periodStart
      )
        return null;
      title = "Seu mês grátis foi aplicado!";
      body = `Sua assinatura está coberta pelo programa de indicação de ${date(event.periodStart)} até ${date(event.periodEnd)}. Não haverá cobrança por esse período. O uso do benefício não reativa uma renovação cancelada.`;
      break;
    case "first_charge_reminder":
      if (
        !validDate(event.chargeAt) ||
        !Number.isSafeInteger(event.amountCents) ||
        event.amountCents <= 0 ||
        event.currency !== "BRL"
      )
        return null;
      title = "Seu período gratuito está terminando";
      body = `Sua primeira cobrança está prevista para ${date(event.chargeAt)}, no valor de ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(event.amountCents / 100)}. Você pode cancelar a renovação antes dessa data na sua assinatura.`;
  }
  return { title, body };
}

export function referralEmailMessage(email: string, name: string, event: ReferralEmailEvent) {
  const reminder = event.kind === "first_charge_reminder";
  const url = resolvePublicWebUrl(
    reminder ? "/app/profissional/assinatura" : "/app/profissional/indicacoes",
  );
  const content = referralNotificationContent(event);
  if (!url || !content) return null;
  const { title, body } = content;
  const messageProps: MessageProps = {
    email,
    template_name: title,
    hello: name.trim() ? `Olá, ${name.trim()}!` : "Olá!",
    invited_title: title,
    invited_description: body,
    btn_accept_invite: reminder ? "Ver minha assinatura" : "Ver minhas indicações",
    url,
    reply_notification: true,
    notification_footer: "Esta mensagem se refere ao seu programa de indicação na Lectum.",
    send_for: "Enviado por",
  };
  return {
    to: email,
    subject: title,
    template: "transactional",
    transportTimeoutMs: 10_000,
    messageProps,
  };
}
