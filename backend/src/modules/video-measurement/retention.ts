import type { PrismaClient } from "@/external/generated/prisma/client";

// Prepared maintenance, never scheduled or invoked at startup. Dry-run unless explicitly enabled.
// The operator must approve retention before enabling collection or this deletion.
export async function expiredMeasurementBatch(db: PrismaClient, apply = false, now = new Date()) {
  if (apply && process.env.MUSE_VIDEO_MEASUREMENT_RETENTION_ENABLED !== "true")
    throw new Error("Measurement retention is not enabled");
  return db.$transaction(
    async (tx) => {
      const rows = await tx.muse_video_delivery.findMany({
        where: { expires_at: { lte: now } },
        orderBy: { expires_at: "asc" },
        take: 500,
        select: { exposure_id: true },
      });
      if (!apply) return { dry_run: true, eligible_in_batch: rows.length, deleted: 0 };
      const result = await tx.muse_video_delivery.deleteMany({
        where: { exposure_id: { in: rows.map((r) => r.exposure_id) }, expires_at: { lte: now } },
      });
      return { dry_run: false, eligible_in_batch: rows.length, deleted: result.count };
    },
    { maxWait: 1000, timeout: 5000 },
  );
}
