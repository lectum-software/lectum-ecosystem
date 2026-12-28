import type { Prisma } from "@/external/generated/prisma/client";

export const PERFORMANCE_DAY_MS = 86_400_000;

export function performanceDay(instant: Date) {
  if (!Number.isFinite(instant.getTime())) throw new Error("Invalid performance day");
  return new Date(Math.floor(instant.getTime() / PERFORMANCE_DAY_MS) * PERFORMANCE_DAY_MS);
}

// All writers acquire shared mode before owner/row locks; finalization is exclusive.
export async function lockPerformanceDay(
  tx: Prisma.TransactionClient,
  activationId: string,
  instant: Date,
  mode: "shared" | "exclusive",
) {
  const key = JSON.stringify([activationId, performanceDay(instant).toISOString()]);
  if (mode === "exclusive")
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(485, hashtext(${key}))`;
  else await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(485, hashtext(${key}))`;
}

export async function retainOpenPerformanceDay(
  tx: Prisma.TransactionClient,
  activationId: string,
  issuedAt: Date,
) {
  await lockPerformanceDay(tx, activationId, issuedAt, "shared");
  const snapshot = await tx.distribution_performance_snapshot.findUnique({
    where: { activation_id_day: { activation_id: activationId, day: performanceDay(issuedAt) } },
    select: { format_version: true },
  });
  return !snapshot || snapshot.format_version === 1;
}
