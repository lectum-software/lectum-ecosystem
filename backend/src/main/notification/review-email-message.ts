import { readFileSync } from "node:fs";
import path from "node:path";
import { resolvePublicWebUrl } from "@/utils/public-origin";

export type ReviewEmailProfessional = {
  id: string;
  name: string;
  gender: string | null;
  verified: boolean;
};

const escapeMarkup = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );

export const reviewEmailPath = (id: string) =>
  `/app/avaliacoes/nova?${new URLSearchParams({ psychologist_id: id, view: "modal" })}`;

export function reviewEmailMessage(
  email: string,
  name: string,
  professionals: ReviewEmailProfessional[],
) {
  if (!professionals.length) return null;
  const singular = professionals.length === 1;
  const rows: string[] = [];
  for (const [index, professional] of professionals.entries()) {
    const url = resolvePublicWebUrl(reviewEmailPath(professional.id));
    if (!url) return null;
    const separator = index ? "border-top:1px solid #dce2e9;" : "";
    const badge = professional.verified
      ? readFileSync(path.resolve("templates/review-verified-badge.hbs"), "utf8").trim()
      : "";
    const title = professional.gender?.toLowerCase() === "feminino" ? "Psicóloga" : "Psicólogo";
    rows.push(
      `<tr><td valign="middle" style="padding:18px 12px 18px 0;${separator}font-family:'Poppins',Arial,sans-serif;font-size:16px;line-height:22px;color:black;overflow-wrap:anywhere"><strong>${escapeMarkup(professional.name)}</strong>${badge}<span style="display:block;margin-top:4px;font-size:12px;line-height:18px;font-weight:400;color:#626b76">${title}</span></td><td width="96" align="right" valign="middle" style="padding:18px 0;${separator}"><a href="${escapeMarkup(url)}" class="button" style="display:inline-block;margin:0;background-color:#004df5;white-space:nowrap;font-family:'Poppins',Arial,sans-serif;font-size:16px;line-height:24px;font-weight:400"><span style="color:#fff !important">Avaliar</span></a></td></tr>`,
    );
  }
  const introduction = singular
    ? "O profissional abaixo respondeu à sua publicação na Lectum por vídeo."
    : "Os profissionais abaixo responderam à sua publicação na Lectum por vídeo.";
  const question = singular
    ? "Você poderia contar se a resposta foi útil e como você se sentiu acolhido(a)?"
    : "Você poderia contar se as respostas foram úteis e como você se sentiu acolhido(a)?";
  const explanation = singular
    ? "Não é necessário ter feito uma consulta com o profissional. A avaliação é sobre a resposta que você recebeu na comunidade."
    : "Não é necessário ter feito uma consulta com os profissionais. A avaliação é sobre as respostas que você recebeu na comunidade.";
  const secondary = (text: string) =>
    `<p class="label" align="center" style="font-size:14px;line-height:20px;font-weight:400;color:#626b76">${text}</p>`;
  return {
    to: email,
    subject: "As respostas que você recebeu foram úteis?",
    template: "transactional",
    transportTimeoutMs: 10_000,
    attachments: professionals.some((professional) => professional.verified)
      ? [
          {
            filename: "verified.png",
            path: path.resolve("templates/assets/verified.png"),
            cid: "lectum-verified",
          },
        ]
      : [],
    messageProps: {
      email,
      template_name: "As respostas que você recebeu foram úteis?",
      hello: name.trim() ? `Olá, ${name.trim()}!` : "Olá!",
      send_for: "Enviado por",
      review_invitation_html: `<p class="label" align="center">${introduction}</p><p class="label" align="center" style="margin-top:34px;margin-bottom:24px"><strong>${question}</strong></p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:12px"><tr><td style="padding-left:30px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;border-top:1px solid #dce2e9;border-bottom:1px solid #dce2e9">${rows.join("")}</table></td></tr></table>${secondary(explanation)}${secondary("Obrigado por compartilhar sua experiência!")}`,
    },
  };
}
