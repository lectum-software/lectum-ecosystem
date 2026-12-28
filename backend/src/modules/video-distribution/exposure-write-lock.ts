import type { Prisma } from "@/external/generated/prisma/client";
import { isExposureWritable } from "./exposure-retention-policy";
import { retainOpenPerformanceDay } from "./performance-day-lock";

// Recheck after waiting for a lock; a pre-transaction lookup may already be stale.
export async function retainWritableExposure(
  tx: Prisma.TransactionClient,
  exposureId: string,
  now = () => new Date(),
) {
  const exposure = await tx.distribution_video_exposure.findUnique({
    where: { id: exposureId },
    select: { activation_id: true, issued_at: true },
  });
  if (
    !exposure ||
    !(await retainOpenPerformanceDay(tx, exposure.activation_id, exposure.issued_at))
  )
    return false;
  const rows = await tx.$queryRaw<{ issued_at: Date }[]>`
    SELECT issued_at FROM distribution_video_exposures
    WHERE id = ${exposureId} FOR KEY SHARE
  `;
  return Boolean(rows[0] && isExposureWritable(rows[0].issued_at, now()));
}
