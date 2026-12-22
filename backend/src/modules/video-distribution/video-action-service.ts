import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { exposureVideoLocator } from "./exposure-video-identity";
import { retainWritableExposure } from "./exposure-write-lock";
import { findVideoActionSource } from "./video-action-source";

export const videoActionSchema = z
  .object({
    exposureId: z.string().min(1).max(128),
    action: z.enum(["useful", "save", "share", "favoriteProfessional"]),
  })
  .strict();

export class DistributionVideoActions {
  private readonly tracking: DistributionExposureTracking;
  constructor(
    private readonly db: PrismaClient,
    activationId = "global-v1",
    mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
    private readonly now = () => new Date(),
  ) {
    this.tracking = new DistributionExposureTracking(db, activationId, mayMeasure, now);
  }

  async record(viewer: DistributionViewer, body: unknown): Promise<boolean> {
    const parsed = videoActionSchema.safeParse(body);
    if (!parsed.success || !viewer.userId) return false;
    const exposure = await this.tracking.currentExposure(viewer, parsed.data.exposureId);
    if (!exposure) return false;
    const locator = exposureVideoLocator(exposure.video_key, exposure.professional_id);
    if (!locator) return false;
    const actorId = viewer.userId;
    const action = parsed.data.action;
    return this.db.$transaction(async (tx) => {
      // Serialize claims by actor/action. Full source keys, not this lock hash,
      // enforce uniqueness across deliveries and retries.
      const lockKey = JSON.stringify([actorId, action]);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(438, hashtext(${lockKey}))`;
      if (!(await retainWritableExposure(tx, exposure.id, this.now))) return false;
      const source = await findVideoActionSource(tx, {
        actorId,
        action,
        locator,
        from: exposure.issued_at,
        until: this.now(),
      });
      if (!source) return false;
      await tx.distribution_video_action.createMany({
        data: {
          exposure_id: exposure.id,
          action,
          source_key: source.key,
          occurred_at: source.occurredAt,
        },
        skipDuplicates: true,
      });
      return (
        (await tx.distribution_video_action.findUnique({
          where: { exposure_id_action: { exposure_id: exposure.id, action } },
        })) !== null
      );
    });
  }
}
