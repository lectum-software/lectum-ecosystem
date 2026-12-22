import type { PrismaClient } from "@/external/generated/prisma/client";
import type { PresentationFeedCandidate } from "@/modules/video-distribution/feed-candidates-repository";
import { DistributionPresentationCandidates } from "@/modules/video-distribution/presentation-candidates-repository";
import type { CommunityAuthorDTO } from "./DTOs/ICommunityDTO";
import { authorSelect } from "./repositories/support/community-feed";
import { toAuthorResponse } from "./repositories/support/community-response";

export type FeedPresentationVideo = {
  batchNumber?: number;
  exposureId: string;
  professionalId: string;
  kind: "presentation";
  postId: null;
  replyId: null;
  mediaId: null;
  presentation: {
    profileId: string;
    mediaUrl: string;
    bio: string;
    author: CommunityAuthorDTO;
  };
};

export async function presentPresentationVideo(
  db: PrismaClient,
  candidate: PresentationFeedCandidate,
  exposureId: string,
  hiddenProfessionalIds: ReadonlySet<string>,
  batchNumber?: number,
): Promise<FeedPresentationVideo | null> {
  if (hiddenProfessionalIds.has(candidate.professionalId)) return null;
  const current = await new DistributionPresentationCandidates(db).lookup(
    candidate.professionalId,
    candidate.profileId,
  );
  if (!current || current.mediaUrl !== candidate.mediaUrl) return null;
  const profile = await db.psychologist_profile.findFirst({
    where: {
      id: current.profileId,
      user_id: current.professionalId,
      video_url: current.mediaUrl,
      published: true,
      deleted: false,
      user: { active: true, deleted: false, role: "psicologo" },
    },
    select: { bio: true, user: { select: authorSelect } },
  });
  if (!profile) return null;
  const author = toAuthorResponse(profile.user, 0, false, undefined, "profile");
  if (!author.verified || author.id !== current.professionalId) return null;
  return {
    ...(batchNumber && batchNumber > 0 ? { batchNumber } : {}),
    exposureId,
    professionalId: current.professionalId,
    kind: "presentation",
    postId: null,
    replyId: null,
    mediaId: null,
    presentation: {
      profileId: current.profileId,
      mediaUrl: current.mediaUrl,
      bio: profile.bio ?? "",
      author,
    },
  };
}
