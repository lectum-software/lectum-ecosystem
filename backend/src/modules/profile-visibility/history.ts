import prisma from "@/infra/database/prisma";
import { reasonLabels } from "./policy";

const labels: Record<string, string> = {
  hidden: "Visibilidade desativada",
  existing_hidden_observed: "Perfil oculto: acompanhamento iniciado",
  preferences_saved: "Motivo e retorno atualizados",
  schedule_cancelled: "Programação cancelada",
  activated_manually: "Perfil reativado manualmente",
  activated_automatically: "Perfil reativado automaticamente",
  automatic_return_blocked: "Retorno automático impedido por pendências",
  reminder_due: "Data do lembrete alcançada",
  notification_available: "Aviso disponível na Lectum",
  email_sent: "Email enviado (entrega não confirmada)",
  email_unconfirmed: "Envio de email sem confirmação",
};
export async function visibilityHistory(profileId: string) {
  const rows = await prisma.profile_visibility_event.findMany({
    where: { pause: { profile_id: profileId } },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: 100,
  });
  return rows.map((row) => {
    const detail =
      row.detail && typeof row.detail === "object" && !Array.isArray(row.detail) ? row.detail : {};
    const reason =
      typeof detail.reason === "string"
        ? reasonLabels[detail.reason as keyof typeof reasonLabels]
        : null;
    const description = [
      reason,
      typeof detail.note === "string" ? detail.note : null,
      typeof detail.return_date === "string" ? `Retorno: ${detail.return_date}` : null,
      detail.return_mode === "auto"
        ? "Reativação automática"
        : detail.return_mode === "reminder"
          ? "Apenas lembrete"
          : null,
      detail.default_delay === true ? "Lembrete em 30 dias" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      id: row.id,
      created_at: row.created_at,
      label: labels[row.kind] ?? "Visibilidade do perfil",
      description,
      source: "profile_visibility_event",
      type: row.kind,
    };
  });
}
