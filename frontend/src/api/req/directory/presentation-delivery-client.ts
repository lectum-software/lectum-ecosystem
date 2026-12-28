import { z } from "zod";

export type PresentationDeliveryIdentity = {
  scope: string;
  visitor_id: string;
  session_id: string;
};
export type PresentationDeliveryRequest = {
  professionalId: string;
  surface: "directory" | "profile";
  mediaUrl: string;
};
const ready = z
  .object({
    status: z.literal("ready"),
    exposureId: z.string().uuid(),
    professionalId: z.string().min(1).max(128),
    profileId: z.string().min(1).max(128),
    mediaUrl: z.string().min(1).max(8192),
  })
  .strict();

export function presentationDeliveryOwner(identity: PresentationDeliveryIdentity | null) {
  return identity
    ? JSON.stringify([identity.scope, identity.visitor_id, identity.session_id])
    : null;
}

export async function requestPresentationDelivery(
  command: PresentationDeliveryRequest,
  signal: AbortSignal,
  options: {
    identity: () => PresentationDeliveryIdentity | null;
    normalizeMedia: (media: string) => string | null;
    send: (
      body: unknown,
      signal: AbortSignal,
      assertCurrent: () => void,
    ) => Promise<{ status: number; data: unknown }>;
  },
) {
  const identity = options.identity();
  const owner = presentationDeliveryOwner(identity);
  if (!identity || !owner || signal.aborted) return null;
  const assertCurrent = () => {
    if (signal.aborted || owner !== presentationDeliveryOwner(options.identity()))
      throw new Error("presentation_context_changed");
  };
  try {
    const response = await options.send(
      {
        professionalId: command.professionalId,
        surface: command.surface,
        visitor_id: identity.visitor_id,
        session_id: identity.session_id,
        measurement_allowed: true,
      },
      signal,
      assertCurrent,
    );
    assertCurrent();
    const result = ready.safeParse(response.data);
    if (response.status !== 200 || !result.success) return null;
    const expected = options.normalizeMedia(command.mediaUrl);
    if (
      !expected ||
      result.data.professionalId !== command.professionalId ||
      options.normalizeMedia(result.data.mediaUrl) !== expected
    )
      return null;
    return { ...result.data, owner };
  } catch {
    return null;
  }
}
