import type { Prisma } from "@/external/generated/prisma/client";
import { performanceDay } from "./performance-day-lock";

// Use within the reader's repeatable-read transaction, before reading raw rows.
export async function assertRawPerformanceWindow(
  tx: Prisma.TransactionClient,
  activationId: string,
  from: Date,
  until?: Date,
) {
  const closed = await tx.distribution_performance_snapshot.findFirst({
    where: {
      activation_id: activationId,
      day: { gte: performanceDay(from), ...(until ? { lt: until } : {}) },
      format_version: { not: 1 },
    },
    select: { day: true },
  });
  if (closed) throw new Error("Performance window requires consolidated history");
}
