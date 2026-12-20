import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/external/generated/prisma/client";
import type { CommunityPostDTO } from "@/modules/api/private/community/DTOs/ICommunityDTO";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";

// Input is the server-built page, not post/video IDs supplied by the visitor.
export class DistributionFeedExposureDelivery {
  private readonly tracking: DistributionExposureTracking;

  constructor(db: PrismaClient, activationId = "global-v1") {
    this.tracking = new DistributionExposureTracking(db, activationId);
  }

  async decorate(
    posts: CommunityPostDTO[],
    viewer: DistributionViewer,
    surface: "home" | "community",
  ) {
    const result: CommunityPostDTO[] = [];
    for (const post of posts) {
      try {
        const reply = post.author.role === "paciente" ? post.highlighted_professional_reply : null;
        const media = reply ?? post;
        if (
          media.media_type !== "video" ||
          !media.media_url ||
          media.author.role !== "psicologo" ||
          (!reply && post.media_items.some((item) => item.media_type === "image"))
        ) {
          result.push(post);
          continue;
        }
        const mediaId = reply
          ? null
          : (post.media_items.find(
              (item) => item.media_type === "video" && item.media_url === post.media_url,
            )?.id ?? null);
        const issued = await this.tracking.issue(viewer, {
          id: randomUUID(),
          issuedAt: new Date(),
          surface,
          professionalId: media.author.id,
          postId: post.id,
          replyId: reply?.id ?? null,
          mediaId,
          kind: reply ? "response" : "original",
          expectedMediaUrl: media.media_url,
        });
        result.push(
          !issued
            ? post
            : reply
              ? {
                  ...post,
                  highlighted_professional_reply: {
                    ...reply,
                    distribution_exposure_id: issued.exposureId,
                  },
                }
              : { ...post, distribution_exposure_id: issued.exposureId },
        );
      } catch {
        // Measurement failure cannot remove content or interrupt the feed.
        result.push(post);
      }
    }
    return result;
  }
}
