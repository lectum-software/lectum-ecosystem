import type { MessageProps } from "@/modules/api/config/nodemailer/types";
import type { buildCourtesyNotice } from "./courtesy-notice-policy";

export const courtesyEmailMessageProps = (
  email: string,
  url: string,
  notice: ReturnType<typeof buildCourtesyNotice>,
): MessageProps => ({
  email,
  template_name: notice.title,
  hello: notice.title,
  invited_description: notice.body,
  btn_accept_invite: notice.action,
  url,
  reply_notification: true,
  notification_footer:
    "Esta mensagem se refere ao período de cortesia do seu Plano Profissional na Lectum.",
  send_for: "Enviado por",
});
