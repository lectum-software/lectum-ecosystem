import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { publicFileKeyFromUrl } from "@/utils/public-origin";
import { verifiedProfessionalProfileWhere } from "@/utils/subscription-entitlement";

export type PresentationVideoCandidate = {
  kind: "presentation";
  professionalId: string;
  profileId: string;
  mediaUrl: string;
};

export class DistributionPresentationCandidates {
  constructor(private readonly db: PrismaClient) {}

  async lookup(
    professionalId: string,
    profileId?: string,
  ): Promise<PresentationVideoCandidate | null> {
    if (!professionalId || profileId === "") return null;
    const profile = await this.db.psychologist_profile.findFirst({
      where: {
        ...(profileId ? { id: profileId } : {}),
        user_id: professionalId,
        deleted: false,
        published: true,
        ...verifiedProfessionalProfileWhere(),
        user: { active: true, deleted: false, role: "psicologo" },
      },
      select: { id: true, video_url: true },
    });
    if (!profile?.video_url) return null;
    const assetId = videoAssetIdFromReference(profile.video_url);
    if (assetId) {
      const asset = await this.db.video_asset.findFirst({
        where: {
          id: assetId,
          owner_id: professionalId,
          context_id: profile.id,
          purpose: "profile_presentation",
          provider: "cloudflare_stream",
          status: "ready",
          deleted: false,
        },
        select: { id: true },
      });
      if (!asset) return null;
    } else if (!publicFileKeyFromUrl(profile.video_url, ["psychologist/video/"])) return null;
    return {
      kind: "presentation",
      professionalId,
      profileId: profile.id,
      mediaUrl: profile.video_url,
    };
  }
}
