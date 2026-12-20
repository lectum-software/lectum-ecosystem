import type { PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { PROFESSIONALS_PER_BATCH } from "./batch-policy";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import {
  INTEREST_WATCHED_FRACTION,
  LONG_INTEREST_PLAYBACK_MS,
  MIN_INTEREST_PLAYBACK_MS,
} from "./retention-policy";

export type BatchInterestEvidence = {
  exposureId: string;
  professionalId: string;
  videoKey: string;
  qualified: boolean;
  retentionInterest: boolean | null;
  profileVisit: boolean;
  interested: boolean;
};

export class DistributionBatchInterest {
  private readonly tracking: DistributionExposureTracking;

  constructor(
    private readonly db: PrismaClient,
    activationId = "global-v1",
    mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
    private readonly now = () => new Date(),
  ) {
    this.tracking = new DistributionExposureTracking(db, activationId, mayMeasure, now);
  }

  // IDs belong to a server-issued batch. Missing evidence never closes an observation.
  async read(viewer: DistributionViewer, exposureIds: readonly string[]) {
    if (
      exposureIds.length > PROFESSIONALS_PER_BATCH ||
      exposureIds.some((id) => !id || id.length > 128) ||
      new Set(exposureIds).size !== exposureIds.length
    )
      throw new Error("Invalid batch exposures");
    const evidence = new Map<string, BatchInterestEvidence>();
    const until = this.now();
    for (const id of exposureIds) {
      const row = await this.tracking.currentExposure(viewer, id);
      if (!row) continue;
      const profileVisit = Boolean(
        await this.db.distribution_profile_entry.findFirst({
          where: {
            exposure_id: row.id,
            occurred_at: { gte: row.issued_at, lte: until },
          },
          select: { id: true },
        }),
      );
      const known =
        row.duration_ms !== null &&
        row.duration_ms > 0 &&
        row.unique_watched_ms !== null &&
        row.retention_effective_ms !== null;
      const retentionInterest = known
        ? row.retention_effective_ms! >= LONG_INTEREST_PLAYBACK_MS ||
          (row.retention_effective_ms! >= MIN_INTEREST_PLAYBACK_MS &&
            row.unique_watched_ms! / row.duration_ms! >= INTEREST_WATCHED_FRACTION)
        : null;
      evidence.set(id, {
        exposureId: id,
        professionalId: row.professional_id,
        videoKey: row.video_key,
        qualified: row.qualified,
        retentionInterest,
        profileVisit,
        interested: profileVisit || retentionInterest === true,
      });
    }
    return evidence;
  }
}
