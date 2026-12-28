import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { publicFileKeyFromUrl } from "@/utils/public-origin";
import { DistributionContactResults } from "./contact-results-repository";
import {
  type DirectoryDistributionCandidate,
  orderDirectoryDistribution,
} from "./directory-policy";
import { DistributionEnrollmentRepository } from "./enrollment-repository";

export class DistributionDirectoryRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
  ) {}

  async rank<T extends DirectoryDistributionCandidate>(
    candidates: readonly T[],
  ): Promise<T[] | null> {
    const assetIds = [
      ...new Set(
        candidates.flatMap(({ item }) => {
          const id = videoAssetIdFromReference(item.video_url);
          return id ? [id] : [];
        }),
      ),
    ];
    const readyOwners = new Map<string, string>();
    for (let offset = 0; offset < assetIds.length; offset += 500) {
      const assets = await this.db.video_asset.findMany({
        where: {
          id: { in: assetIds.slice(offset, offset + 500) },
          purpose: "profile_presentation",
          status: "ready",
          deleted: false,
          provider: "cloudflare_stream",
          owner: { active: true, deleted: false },
        },
        select: { id: true, owner_id: true },
      });
      for (const asset of assets) readyOwners.set(asset.id, asset.owner_id);
    }
    const available = candidates.filter(({ item }) => {
      const assetId = videoAssetIdFromReference(item.video_url);
      return assetId
        ? readyOwners.get(assetId) === item.user.id
        : Boolean(publicFileKeyFromUrl(item.video_url, ["psychologist/video/"]));
    });
    const eligible = new Set(
      available.filter(({ ranking }) => ranking.isVerified).map(({ item }) => item.user.id),
    );
    await new DistributionEnrollmentRepository(this.db, this.activationId).enroll([...eligible]);
    const snapshot = await new DistributionContactResults(this.db, this.activationId).queue(
      eligible,
    );
    if (!snapshot) return null;
    // Defensive fallback if eligibility changes while the snapshot is being read.
    return (
      orderDirectoryDistribution(available, snapshot.professionalIds, snapshot.results) ?? [
        ...available.filter(({ ranking }) => ranking.isVerified),
        ...available.filter(({ ranking }) => !ranking.isVerified),
      ]
    );
  }
}
