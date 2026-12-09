export const REGISTRATION_CONFIRMATION_PREFIX = "registration_confirmation.";

export const registrationConfirmationLabels = {
  send_accepted: "Envio aceito; confirmação pendente",
  send_failed: "Falha no envio do código",
  code_incorrect: "Tentativa com código incorreto",
  code_expired: "Tentativa com código expirado",
  device_unavailable: "Dispositivo não identificado na confirmação",
  confirmed: "E-mail confirmado",
  unknown: "Sem histórico de confirmação",
} as const;

export type RegistrationConfirmationReason = keyof typeof registrationConfirmationLabels;
export type RegistrationConfirmationEvent = Exclude<RegistrationConfirmationReason, "unknown">;

export const registrationConfirmationSummary = (
  event?: { action: string; createdAt: Date } | null,
) => {
  const candidate = event?.action.startsWith(REGISTRATION_CONFIRMATION_PREFIX)
    ? event.action.slice(REGISTRATION_CONFIRMATION_PREFIX.length)
    : "unknown";
  const reason: RegistrationConfirmationReason = Object.hasOwn(
    registrationConfirmationLabels,
    candidate,
  )
    ? (candidate as RegistrationConfirmationReason)
    : "unknown";

  return {
    reason,
    label: registrationConfirmationLabels[reason],
    observed_at: reason === "unknown" ? null : (event?.createdAt ?? null),
  };
};
