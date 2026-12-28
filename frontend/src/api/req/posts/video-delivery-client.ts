import { z } from "zod";
import {
  type PresentationDeliveryIdentity,
  presentationDeliveryOwner,
} from "../directory/presentation-delivery-client";

export type PostVideoDeliveryRequest = {
  professionalId: string;
  postId: string;
  replyId: string | null;
  mediaId: string | null;
  mediaUrl: string;
};
const ready = z
  .object({
    status: z.literal("ready"),
    exposureId: z.string().uuid(),
    professionalId: z.string().min(1).max(128),
    postId: z.string().min(1).max(128),
    replyId: z.string().min(1).max(128).nullable(),
    mediaId: z.string().min(1).max(128).nullable(),
    mediaUrl: z.string().min(1).max(8192),
  })
  .strict();

export async function requestPostVideoDelivery(
  command: PostVideoDeliveryRequest,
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
      throw new Error("post_video_context_changed");
  };
  try {
    const response = await options.send(
      {
        postId: command.postId,
        replyId: command.replyId,
        mediaId: command.mediaId,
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
      result.data.postId !== command.postId ||
      result.data.replyId !== command.replyId ||
      result.data.mediaId !== command.mediaId ||
      options.normalizeMedia(result.data.mediaUrl) !== expected
    )
      return null;
    return { ...result.data, owner };
  } catch {
    return null;
  }
}
