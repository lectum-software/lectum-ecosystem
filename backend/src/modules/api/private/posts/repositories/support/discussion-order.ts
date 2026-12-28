import prisma from "@/infra/database/prisma";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import {
  discussionOrders,
  orderDiscussionItems,
} from "@/modules/video-distribution/discussion-order";
import { discussionProfessionalOrder } from "@/modules/video-distribution/discussion-service";
import { publicFileKeyFromUrl } from "@/utils/public-origin";
import { isProfessionalVerified, type ReplyBaseResult } from "./post-response";

export async function createDiscussionOrder(
  postId: string,
  replies: ReplyBaseResult[],
  featured?: string,
) {
  const assets = new Map<string, { owner_id: string; context_id: string | null }>();
  const ids = [
    ...new Set(
      replies.flatMap((reply) => {
        const id = videoAssetIdFromReference(reply.media_url);
        return id ? [id] : [];
      }),
    ),
  ];
  for (let offset = 0; offset < ids.length; offset += 500) {
    const ready = await prisma.video_asset.findMany({
      where: {
        id: { in: ids.slice(offset, offset + 500) },
        deleted: false,
        status: "ready",
        provider: "cloudflare_stream",
        purpose: "community_reply",
      },
      select: { id: true, owner_id: true, context_id: true },
    });
    for (const asset of ready) assets.set(asset.id, asset);
  }
  const professional = (reply: ReplyBaseResult) => {
    if (
      reply.author.role !== "psicologo" ||
      !reply.author.active ||
      reply.author.deleted ||
      !isProfessionalVerified(reply.author.psychologist_profile) ||
      reply.media_type !== "video"
    )
      return null;
    const id = videoAssetIdFromReference(reply.media_url);
    const available = id
      ? assets.get(id)?.owner_id === reply.author.id && assets.get(id)?.context_id === postId
      : Boolean(publicFileKeyFromUrl(reply.media_url, ["posts/media/"]));
    return available ? reply.author.id : null;
  };
  const eligible = replies.flatMap((reply) => {
    const id = professional(reply);
    return id ? [id] : [];
  });
  const professionalIds = await discussionProfessionalOrder(eligible);
  const ordered = orderDiscussionItems(
    replies,
    professionalIds,
    professional,
    (reply) => reply.id,
    featured,
  );
  return discussionOrders.create({
    postId,
    professionalIds,
    replyIds: ordered.map((reply) => reply.id),
    featuredReplyId: ordered.some((reply) => reply.id === featured && professional(reply))
      ? featured!
      : null,
  });
}
