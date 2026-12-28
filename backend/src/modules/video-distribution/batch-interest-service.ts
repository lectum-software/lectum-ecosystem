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
  relatedInterest?: boolean;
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
  async read(viewer: DistributionViewer, exposureIds: readonly string[], includeRelated = false) {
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
        ...(includeRelated
          ? { relatedInterest: await this.relatedInterest(viewer, row, until) }
          : {}),
      });
    }
    return evidence;
  }

  private async relatedInterest(
    viewer: DistributionViewer,
    original: NonNullable<Awaited<ReturnType<DistributionExposureTracking["currentExposure"]>>>,
    until: Date,
  ) {
    // Only newer deliveries can carry interest forward. Rechecking the current
    // catalog prevents removed videos from sustaining a loaded recommendation.
    const candidates = await this.db.$queryRaw<{ id: string }[]>`
      SELECT e.id FROM distribution_video_exposures e
      WHERE e.activation_id = ${original.activation_id}
        AND e.visitor_key = ${original.visitor_key}
        AND e.professional_id = ${original.professional_id}
        AND e.issued_at > ${original.issued_at} AND e.issued_at <= ${until}
        AND (
          (e.duration_ms > 0 AND e.unique_watched_ms IS NOT NULL
            AND (e.retention_effective_ms >= ${LONG_INTEREST_PLAYBACK_MS}
              OR (e.retention_effective_ms >= ${MIN_INTEREST_PLAYBACK_MS}
                AND e.unique_watched_ms >= e.duration_ms * ${INTEREST_WATCHED_FRACTION}::numeric)))
          OR EXISTS (SELECT 1 FROM distribution_profile_entries p
            WHERE p.exposure_id = e.id AND p.occurred_at >= e.issued_at
              AND p.occurred_at <= ${until})
        )
      ORDER BY e.issued_at DESC, e.id DESC LIMIT 20
    `;
    for (const candidate of candidates) {
      const evidence = await this.read(viewer, [candidate.id]);
      if (evidence.get(candidate.id)?.interested) return true;
    }
    return false;
  }
}
