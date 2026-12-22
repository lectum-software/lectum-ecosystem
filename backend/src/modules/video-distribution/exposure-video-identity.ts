import { createHash } from "node:crypto";
import { z } from "zod";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { publicFileKeyFromUrl } from "@/utils/public-origin";
import type { FeedVideoCandidate } from "./feed-candidates-repository";
import type { PresentationVideoCandidate } from "./presentation-candidates-repository";

const id = z.string().min(1).max(128);
const keySchema = z.tuple([
  z.literal("v1"),
  z.enum(["original", "response"]),
  id,
  id.nullable(),
  id.nullable(),
  z.string().regex(/^[a-f0-9]{64}$/),
]);

const presentationKeySchema = z.tuple([
  z.literal("v2"),
  z.literal("presentation"),
  id,
  z.string().regex(/^[a-f0-9]{64}$/),
]);

export function exposureVideoKey(
  candidate: FeedVideoCandidate | PresentationVideoCandidate,
): string {
  const assetId = videoAssetIdFromReference(candidate.mediaUrl);
  const legacy = assetId
    ? null
    : publicFileKeyFromUrl(candidate.mediaUrl, [
        candidate.kind === "presentation" ? "psychologist/video/" : "posts/media/",
      ]);
  if (!assetId && !legacy) throw new Error("Unavailable exposure media identity");
  const fingerprint = createHash("sha256")
    .update(assetId ? `asset:${assetId}` : `file:${legacy}`)
    .digest("hex");
  if (candidate.kind === "presentation")
    return JSON.stringify(
      presentationKeySchema.parse(["v2", "presentation", candidate.profileId, fingerprint]),
    );
  return JSON.stringify(
    keySchema.parse([
      "v1",
      candidate.kind,
      candidate.postId,
      candidate.replyId,
      candidate.mediaId,
      fingerprint,
    ]),
  );
}

export function exposureVideoLocator(key: string, professionalId: string) {
  if (key.length > 1024) return null;
  try {
    const value: unknown = JSON.parse(key);
    const presentation = presentationKeySchema.safeParse(value);
    if (presentation.success)
      return { professionalId, kind: "presentation" as const, profileId: presentation.data[2] };
    const parsed = keySchema.safeParse(value);
    if (!parsed.success) return null;
    const [, kind, postId, replyId, mediaId] = parsed.data;
    return { professionalId, kind, postId, replyId, mediaId };
  } catch {
    return null;
  }
}
