import prisma from "@/infra/database/prisma";
import {
  REGISTRATION_CONFIRMATION_PREFIX,
  type RegistrationConfirmationEvent,
} from "@/utils/registration-confirmation";

export const recordRegistrationConfirmation = async (
  userId: string | null | undefined,
  event: RegistrationConfirmationEvent,
) => {
  if (!userId) return;
  const observedAt = new Date();
  try {
    // Private audit trail: never persist the code, email or provider response.
    await prisma.log__user.create({
      data: {
        ref_id: userId,
        action: `${REGISTRATION_CONFIRMATION_PREFIX}${event}`,
        createdAt: observedAt,
      },
    });
  } catch {
    // Diagnostics must not turn successful confirmation into an authentication failure.
    console.warn("[AUTH] Registration confirmation diagnostic could not be recorded.");
  }
};
