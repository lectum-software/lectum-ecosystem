import type { Prisma } from "@/external/generated/prisma/client";
import { resolvePublicWebUrl } from "@/utils/public-origin";

export const VISIBILITY_NOTICE_KEY = "profile_visibility_return";
export const visibilityNoticeContent = (kind: string) =>
  kind === "auto"
    ? {
        title: "Seu perfil voltou a ficar visível",
        body: "Reativamos seu perfil automaticamente, conforme a programação. Você já pode aparecer para pacientes novamente.",
      }
    : kind === "blocked"
      ? {
          title: "Confira seu perfil para voltar a aparecer",
          body: "Não foi possível reativar automaticamente. Confira as pendências do perfil. Ele continua oculto.",
        }
      : {
          title: "Quer voltar a aparecer para pacientes?",
          body:
            kind === "30"
              ? "Faz 30 dias que você ocultou seu perfil. Reative quando estiver pronto para receber novos contatos."
              : "Chegou a data que você escolheu para lembrar do seu retorno. Seu perfil continua oculto. Reative quando estiver pronto.",
        };
export async function enqueueVisibilityNotice(
  tx: Prisma.TransactionClient,
  input: { pauseId: string; revision: number; userId: string; kind: string },
) {
  const id = `visibility_${input.pauseId}_${input.revision}`;
  const content = visibilityNoticeContent(input.kind);
  await tx.notification.createMany({
    data: [
      {
        id,
        user_id: input.userId,
        message_key: VISIBILITY_NOTICE_KEY,
        redirect: "/app/profissional/perfil",
        message_props: content,
      },
    ],
    skipDuplicates: true,
  });
  await tx.notification_delivery.createMany({
    data: [
      {
        id,
        user_id: input.userId,
        source: "automatic",
        trigger_key: VISIBILITY_NOTICE_KEY,
        channel: "email",
        status: "queued",
        metadata: input,
      },
    ],
    skipDuplicates: true,
  });
  await tx.profile_visibility_event.create({
    data: {
      pause_id: input.pauseId,
      kind: "notification_available",
      detail: { kind: input.kind, channel: "in_app", deliveryId: id },
    },
  });
}
export function visibilityEmail(email: string, name: string, kind: string) {
  const url = resolvePublicWebUrl("/app/profissional/perfil");
  if (!url) return null;
  const { title, body } = visibilityNoticeContent(kind);
  return {
    to: email,
    subject: title,
    template: "transactional",
    transportTimeoutMs: 10_000,
    messageProps: {
      email,
      template_name: title,
      hello: name ? `Olá, ${name}!` : "Olá!",
      invited_title: title,
      invited_description: body,
      btn_accept_invite: kind === "auto" ? "Ver meu perfil" : "Reativar meu perfil",
      url,
      reply_notification: true,
      notification_footer: "Esta mensagem se refere à visibilidade do seu perfil na Lectum.",
      send_for: "Enviado por",
    },
  };
}
