import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { assertRawPerformanceWindow } from "./raw-performance-window";
import type { RetentionTier } from "./video-interest-policy";

export type RetentionCohort = {
  qualifiedOpportunities: number;
  measuredOpportunities: number;
  unknownOpportunities: number;
  tiers: Record<RetentionTier, number>;
  effectiveMs: number;
  uniqueWatchedMs: number;
  durationMs: number;
};

type Aggregate = {
  retention_tier: number | null;
  _count: { _all: number };
  _sum: {
    retention_effective_ms: number | null;
    unique_watched_ms: number | null;
    duration_ms: number | null;
  };
};

const empty = (): RetentionCohort => ({
  qualifiedOpportunities: 0,
  measuredOpportunities: 0,
  unknownOpportunities: 0,
  tiers: { 0: 0, 25: 0, 50: 0, 75: 0, 100: 0 },
  effectiveMs: 0,
  uniqueWatchedMs: 0,
  durationMs: 0,
});

function add(cohort: RetentionCohort, row: Aggregate) {
  const count = row._count._all;
  if (!Number.isSafeInteger(count) || count < 0)
    throw new Error("Invalid retention evidence count");
  cohort.qualifiedOpportunities += count;
  if (!Number.isSafeInteger(cohort.qualifiedOpportunities))
    throw new Error("Invalid retention evidence total");
  if (row.retention_tier === null) {
    cohort.unknownOpportunities += count;
    return;
  }
  if (![0, 25, 50, 75, 100].includes(row.retention_tier))
    throw new Error("Invalid retention evidence tier");
  if (
    row._sum.retention_effective_ms === null ||
    row._sum.unique_watched_ms === null ||
    row._sum.duration_ms === null ||
    row._sum.duration_ms <= 0 ||
    row._sum.unique_watched_ms > row._sum.duration_ms
  )
    throw new Error("Incomplete retention evidence");
  cohort.measuredOpportunities += count;
  cohort.tiers[row.retention_tier as RetentionTier] += count;
  cohort.effectiveMs += row._sum.retention_effective_ms;
  cohort.uniqueWatchedMs += row._sum.unique_watched_ms;
  cohort.durationMs += row._sum.duration_ms;
  if (
    ![
      cohort.qualifiedOpportunities,
      cohort.effectiveMs,
      cohort.uniqueWatchedMs,
      cohort.durationMs,
    ].every((value) => Number.isSafeInteger(value) && value >= 0)
  )
    throw new Error("Invalid retention evidence totals");
}

// Internal read model. No synthetic zero-click evidence or visitor-level data.
export class DistributionRetentionEvidence {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
  ) {}

  async read(input: {
    professionalId: string;
    contextKey: string;
    videoKeys: readonly string[];
    from: Date;
    until: Date;
  }) {
    if (
      !input.professionalId.trim() ||
      !input.contextKey.trim() ||
      input.contextKey.length > 128 ||
      input.videoKeys.length === 0 ||
      input.videoKeys.length > 100 ||
      input.videoKeys.some((key) => !key.trim() || key.length > 1024) ||
      !Number.isFinite(input.from.getTime()) ||
      !Number.isFinite(input.until.getTime()) ||
      input.from >= input.until
    )
      throw new Error("Invalid retention evidence query");
    const videoKeys = [...new Set(input.videoKeys)];
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
          select: { activated_at: true },
        });
        if (!activation) return null;
        const from = new Date(Math.max(input.from.getTime(), activation.activated_at.getTime()));
        await assertRawPerformanceWindow(tx, this.activationId, from, input.until);
        const where: Prisma.distribution_video_exposureWhereInput = {
          activation_id: this.activationId,
          context_key: input.contextKey,
          qualified: true,
          issued_at: {
            gte: from,
            lt: input.until,
          },
        };
        const sums = {
          retention_effective_ms: true,
          unique_watched_ms: true,
          duration_ms: true,
        } as const;
        const rows = await tx.distribution_video_exposure.groupBy({
          by: ["video_key", "retention_tier"],
          where: { ...where, professional_id: input.professionalId, video_key: { in: videoKeys } },
          _count: { _all: true },
          _sum: sums,
        });
        const baseline = await tx.distribution_video_exposure.groupBy({
          by: ["retention_tier"],
          where: { ...where, video_key: { notIn: videoKeys } },
          _count: { _all: true },
          _sum: sums,
        });
        const videos = new Map(videoKeys.map((key) => [key, empty()]));
        for (const row of rows) add(videos.get(row.video_key)!, row);
        const reference = empty();
        for (const row of baseline) add(reference, row);
        return { contextKey: input.contextKey, videos, reference };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
