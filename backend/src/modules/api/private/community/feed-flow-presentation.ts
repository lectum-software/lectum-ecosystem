import type { PrismaClient } from "@/external/generated/prisma/client";
import { PROFESSIONALS_PER_BATCH } from "@/modules/video-distribution/batch-policy";
import { DistributionFeedCandidatesRepository } from "@/modules/video-distribution/feed-candidates-repository";
import type {
  FeedDeliveryChange,
  FeedFlowResult,
} from "@/modules/video-distribution/persisted-feed-flow";
import { getPostIdsWithPsychologistReplies } from "@/utils/community-post-replies";
import { getMutedPostIds } from "@/utils/post-notification-mute";
import type { CommunityPostDTO } from "./DTOs/ICommunityDTO";
import { type FeedPresentationVideo, presentPresentationVideo } from "./feed-presentation-video";
import { postSelect } from "./repositories/support/community-feed";
import {
  getFollowedCommunityIds,
  getPostCurrentVotes,
  getSavedPostIds,
  getSavedReplyIds,
} from "./repositories/support/community-ranking";
import { toPostResponse } from "./repositories/support/community-response";
import { getOtherProfessionalReplyAuthors } from "./repositories/support/other-professional-replies";

export type FeedFlowVideo = {
  batchNumber?: number;
  exposureId: string;
  professionalId: string;
  postId: string;
  replyId: string | null;
  mediaId: string | null;
  kind: "original" | "response";
  post: CommunityPostDTO;
};

export type FeedFlowPresentation<T = FeedFlowVideo> =
  | { status: "pending" | "conflict" | "unavailable" | "disabled" }
  | {
      status: "ready" | "exhausted";
      stateId: string;
      revision: number;
      videos: T[];
      changes?: FeedDeliveryChange[];
    };

export function presentFeedFlowResult(
  db: PrismaClient,
  result: FeedFlowResult,
  userId: string | null,
  hiddenProfessionalIds?: ReadonlySet<string>,
  allowPresentations?: false,
): Promise<FeedFlowPresentation>;
export function presentFeedFlowResult(
  db: PrismaClient,
  result: FeedFlowResult,
  userId: string | null,
  hiddenProfessionalIds: ReadonlySet<string>,
  allowPresentations: boolean,
): Promise<FeedFlowPresentation<FeedFlowVideo | FeedPresentationVideo>>;
export async function presentFeedFlowResult(
  db: PrismaClient,
  result: FeedFlowResult,
  userId: string | null,
  hiddenProfessionalIds: ReadonlySet<string> = new Set(),
  allowPresentations = false,
): Promise<FeedFlowPresentation<FeedFlowVideo | FeedPresentationVideo>> {
  if (result.status !== "ready" && result.status !== "exhausted") {
    return { status: result.status };
  }
  const { members } = result.state;
  if (members.length > PROFESSIONALS_PER_BATCH) throw new Error("invalid_feed_delivery_size");
  const videos: (FeedFlowVideo | FeedPresentationVideo)[] = [];
  if (members.length) {
    const postIds = [
      ...new Set(
        members.flatMap((member) => (member.candidate.postId ? [member.candidate.postId] : [])),
      ),
    ];
    const replyIds = members.flatMap((member) =>
      member.candidate.replyId ? [member.candidate.replyId] : [],
    );
    const posts = await db.community_post.findMany({
      where: {
        id: { in: postIds },
        deleted: false,
        status: "publicado",
        author: { active: true, deleted: false },
        community: { active: true, deleted: false },
      },
      select: {
        ...postSelect,
        replies: {
          ...postSelect.replies,
          // The queue may select a nested reply. Do not load/rank all replies again.
          where: { id: { in: replyIds }, deleted: false, author: postSelect.replies.where.author },
        },
      },
    });
    const account = userId ?? undefined;
    const votes = await getPostCurrentVotes(account, postIds, db);
    const savedPosts = await getSavedPostIds(account, postIds, db);
    const savedReplies = await getSavedReplyIds(account, replyIds, db);
    const follows = await getFollowedCommunityIds(
      account,
      posts.map((post) => post.community.id),
      db,
    );
    const muted = await getMutedPostIds(account, postIds, db);
    const replied = await getPostIdsWithPsychologistReplies(postIds, undefined, db);
    const byId = new Map(posts.map((post) => [post.id, post]));
    const catalog = new DistributionFeedCandidatesRepository(db);
    for (const member of members) {
      const candidate = member.candidate;
      if (candidate.kind === "presentation") {
        if (allowPresentations && candidate.professionalId === member.professionalId) {
          const presentation = await presentPresentationVideo(
            db,
            candidate,
            member.exposureId,
            hiddenProfessionalIds,
            result.state.batchNumber ?? undefined,
          );
          if (presentation) videos.push(presentation);
        }
        continue;
      }
      const source = byId.get(candidate.postId);
      if (!source || source.community.slug !== candidate.communitySlug) continue;
      const current = await catalog.lookup(candidate);
      if (
        !current ||
        current.mediaUrl !== candidate.mediaUrl ||
        current.communitySlug !== candidate.communitySlug
      )
        continue;
      const reply = candidate.replyId
        ? source.replies.find((item) => item.id === candidate.replyId)
        : undefined;
      if (
        candidate.kind === "response" &&
        (!reply ||
          reply.author.id !== member.professionalId ||
          reply.media_url !== candidate.mediaUrl)
      )
        continue;
      const selectedMedia = candidate.mediaId
        ? source.media_items.find((item) => item.id === candidate.mediaId)
        : source;
      if (
        candidate.kind === "original" &&
        (source.author.id !== member.professionalId ||
          !selectedMedia ||
          selectedMedia.media_url !== candidate.mediaUrl ||
          selectedMedia.media_type !== "video")
      )
        continue;
      const others = reply
        ? await getOtherProfessionalReplyAuthors(
            db,
            new Map([[source.id, reply]]),
            hiddenProfessionalIds,
          )
        : new Map();
      const post = toPostResponse(
        source,
        votes.get(source.id) ?? null,
        savedPosts.has(source.id),
        follows,
        savedReplies,
        undefined,
        reply ?? null,
        muted.has(source.id),
        replied.has(source.id),
        others.get(source.id),
      );
      if (reply) {
        if (!post.highlighted_professional_reply) continue;
        post.highlighted_professional_reply.distribution_exposure_id = member.exposureId;
        // Parent text/images remain context; an unrelated original video is not this delivery.
        post.media_items = post.media_items.filter((item) => item.media_type !== "video");
        if (post.media_type === "video") {
          post.media_url = null;
          post.media_type = null;
          post.thumbnail_url = null;
        }
      } else {
        post.distribution_exposure_id = member.exposureId;
        post.media_url = candidate.mediaUrl;
        post.media_type = "video";
        post.thumbnail_url = selectedMedia!.thumbnail_url;
        post.media_items = [
          {
            id: candidate.mediaId,
            media_url: candidate.mediaUrl,
            media_type: "video",
            thumbnail_url: post.thumbnail_url,
            position: 0,
          },
        ];
      }
      videos.push({
        ...(result.state.batchNumber && result.state.batchNumber > 0
          ? { batchNumber: result.state.batchNumber }
          : {}),
        exposureId: member.exposureId,
        professionalId: member.professionalId,
        postId: candidate.postId,
        replyId: candidate.replyId,
        mediaId: candidate.mediaId,
        kind: candidate.kind,
        post,
      });
    }
  }
  // Omit invalidated media without spending a turn or issuing a replacement exposure.
  return {
    status: videos.length ? "ready" : "exhausted",
    stateId: result.state.id,
    revision: result.state.revision,
    ...(result.changes ? { changes: result.changes } : {}),
    videos,
  };
}
