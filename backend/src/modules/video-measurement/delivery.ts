import type { PrismaClient } from "@/external/generated/prisma/client";
import { measurementEnabled, measurementRef } from "./config";
import { recordMuseSignal } from "./operational-signals";
import { MEASUREMENT_POLICY, RETENTION_MS } from "./policy";

export type DeliveryMetadata = {
  exposureId: string;
  videoAssetId: string | null;
  communitySlug: string | null;
  surface: string;
  flowId?: string;
  position?: number;
  fold?: number;
  reason: "continuation" | "presentation" | "queue" | "launch" | "catalog_delivery";
};
// This release identifies the selection code baseline, not a recomputed historical version.
export const MEASURED_ALGORITHM_VERSION = "distribution-0.1.1048";
const pending = new Set<Promise<void>>();
let failed = 0;
let dropped = 0;
export const deliveryWriteHealth = () => ({ pending: pending.size, failed, dropped });
export async function settleMeasurementDeliveries() {
  await Promise.all([...pending]);
}

export function recordMeasurementDelivery(db: PrismaClient, metadata: DeliveryMetadata) {
  if (!measurementEnabled()) return;
  if (pending.size >= 32) {
    dropped += 1;
    recordMuseSignal("delivery_dropped");
    return;
  }
  // Independent bounded side effect: no await in selection, player or navigation.
  const task = (async () => {
    try {
      await db.$transaction(
        async (tx) => {
          await tx.$executeRaw`SET LOCAL statement_timeout = '1500ms'`;
          const exposure = await tx.distribution_video_exposure.findUnique({
            where: { id: metadata.exposureId },
            select: { professional_id: true, video_key: true, issued_at: true },
          });
          if (!exposure) {
            dropped += 1;
            recordMuseSignal("delivery_dropped");
            return;
          }
          const now = new Date();
          await tx.muse_video_delivery.createMany({
            data: {
              exposure_id: metadata.exposureId,
              professional_id: exposure.professional_id,
              video_key: exposure.video_key,
              video_asset_id: metadata.videoAssetId,
              community_slug: metadata.communitySlug,
              surface: metadata.surface,
              flow_ref: metadata.flowId
                ? measurementRef(
                    "flow",
                    metadata.flowId,
                    now,
                    process.env.MUSE_VIDEO_MEASUREMENT_KEY!,
                  )
                : null,
              position: metadata.position ?? null,
              fold: metadata.fold ?? null,
              reason: metadata.reason,
              algorithm_version: MEASURED_ALGORITHM_VERSION,
              policy_version: MEASUREMENT_POLICY,
              delivered_at: now,
              expires_at: new Date(now.getTime() + RETENTION_MS),
            },
            skipDuplicates: true,
          });
        },
        { maxWait: 1000, timeout: 2000 },
      );
    } catch {
      failed += 1;
      recordMuseSignal("delivery_failed");
    }
  })();
  pending.add(task);
  void task.finally(() => pending.delete(task));
}
