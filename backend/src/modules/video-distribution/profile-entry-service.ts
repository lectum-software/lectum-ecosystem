import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { PROFILE_ATTRIBUTION_WINDOW_MS } from "./attribution-policy";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { retainWritableExposure } from "./exposure-write-lock";

export const profileEntrySchema = z
  .object({
    eventId: z.string().uuid(),
    exposureId: z.string().min(1).max(128),
  })
  .strict();

export type VideoContactOrigin = {
  distribution_exposure_id: string;
  distribution_profile_entry_id: string | null;
};

export class DistributionProfileEntries {
  private readonly tracking: DistributionExposureTracking;

  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
    private readonly now = () => new Date(),
  ) {
    this.tracking = new DistributionExposureTracking(db, activationId, mayMeasure, now);
  }

  async record(viewer: DistributionViewer, body: unknown) {
    const parsed = profileEntrySchema.safeParse(body);
    if (!parsed.success) return false;
    const exposure = await this.tracking.currentExposure(viewer, parsed.data.exposureId);
    if (!exposure) return false;
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(433, hashtext(${parsed.data.eventId}))`;
      if (!(await retainWritableExposure(tx, exposure.id, this.now))) return false;
      const existing = await tx.distribution_profile_entry.findUnique({
        where: { id: parsed.data.eventId },
      });
      if (existing) return existing.exposure_id === exposure.id;
      await tx.distribution_profile_entry.create({
        data: { id: parsed.data.eventId, exposure_id: exposure.id, occurred_at: this.now() },
      });
      return true;
    });
  }

  async contactOrigin(
    viewer: DistributionViewer,
    professionalId: string,
    source: { exposureId?: string; fromProfile?: boolean },
  ): Promise<VideoContactOrigin | null> {
    if (!viewer.measurementAllowed || professionalId === viewer.userId) return null;
    // Ambiguous or absent origin must not acquire attribution from a previous visit.
    if (source.exposureId && source.fromProfile) return null;
    if (source.exposureId) {
      const row = await this.tracking.currentExposure(viewer, source.exposureId);
      return row?.professional_id === professionalId
        ? { distribution_exposure_id: row.id, distribution_profile_entry_id: null }
        : null;
    }
    if (!source.fromProfile || (!viewer.userId && !viewer.visitorKey)) return null;
    const now = this.now();
    const entry = await this.db.distribution_profile_entry.findFirst({
      where: {
        occurred_at: { gte: new Date(now.getTime() - PROFILE_ATTRIBUTION_WINDOW_MS), lte: now },
        exposure: {
          activation_id: this.activationId,
          professional_id: professionalId,
          visitor_key: viewer.userId ? `u:${viewer.userId}` : `v:${viewer.visitorKey}`,
        },
      },
      orderBy: [{ occurred_at: "desc" }, { id: "asc" }],
    });
    if (!entry) return null;
    const row = await this.tracking.currentExposure(viewer, entry.exposure_id);
    if (!row || row.professional_id !== professionalId) return null;
    return { distribution_exposure_id: row.id, distribution_profile_entry_id: entry.id };
  }
}
