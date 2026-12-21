import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import {
  MAX_PERFORMANCE_CANDIDATES,
  type PerformanceAggregate,
  performanceCohort,
} from "./performance-evidence-repository";
import { MAX_DAILY_PERFORMANCE_GROUPS } from "./performance-snapshot-repository";

const DAY_MS = 86_400_000;
export const MAX_PERFORMANCE_HISTORY_DAYS = 31;
const count = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const totalsSchema = z
  .object({
    deliveries: count,
    qualified: count,
    opportunities: count,
    conversions: count,
    visits: count,
    useful: count,
    saves: count,
    shares: count,
    favorites: count,
    measured: count,
    tier25: count,
    tier50: count,
    tier75: count,
    tier100: count,
    playbackMeasured: count,
    effectiveMs: count,
    retentionEffectiveMs: count,
    uniqueWatchedMs: count,
    durationMs: count,
    watchedFractionPpm: count,
  })
  .strict();
const rowsSchema = z
  .array(
    z
      .object({
        professional_id: z.string().min(1).max(128),
        video_key: z.string().min(1).max(1024),
        context_key: z.string().min(1).max(128),
        totals: totalsSchema,
      })
      .strict(),
  )
  .max(MAX_DAILY_PERFORMANCE_GROUPS);
type Totals = z.infer<typeof totalsSchema>;

function validateTotals(totals: Totals) {
  if (
    totals.opportunities > totals.deliveries ||
    totals.playbackMeasured > totals.deliveries ||
    totals.uniqueWatchedMs > totals.durationMs ||
    totals.retentionEffectiveMs > totals.effectiveMs ||
    totals.durationMs < totals.playbackMeasured ||
    (totals.playbackMeasured === 0 &&
      (totals.durationMs !== 0 ||
        totals.uniqueWatchedMs !== 0 ||
        totals.retentionEffectiveMs !== 0)) ||
    BigInt(totals.watchedFractionPpm) > BigInt(totals.playbackMeasured) * 1000000n
  )
    throw new Error("Invalid historical performance totals");
  const aggregate: PerformanceAggregate = {
    video_key: null,
    qualified: BigInt(totals.qualified),
    opportunities: BigInt(totals.opportunities),
    conversions: BigInt(totals.conversions),
    visits: BigInt(totals.visits),
    useful: BigInt(totals.useful),
    saves: BigInt(totals.saves),
    shares: BigInt(totals.shares),
    favorites: BigInt(totals.favorites),
    measured: BigInt(totals.measured),
    tier25: BigInt(totals.tier25),
    tier50: BigInt(totals.tier50),
    tier75: BigInt(totals.tier75),
    tier100: BigInt(totals.tier100),
  };
  return aggregate;
}

function combine(previous: Totals | undefined, next: Totals): Totals {
  const combined = { ...next };
  for (const key of Object.keys(next) as (keyof Totals)[]) {
    const value = next[key] + (previous?.[key] ?? 0);
    if (!Number.isSafeInteger(value)) throw new Error("Historical performance total overflow");
    combined[key] = value;
  }
  return combined;
}

// Reporting foundation only: revisable snapshots are never a raw-data deletion receipt.
export class DistributionPerformanceHistory {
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
    const start = input.from.getTime();
    const end = input.until.getTime();
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start % DAY_MS ||
      end % DAY_MS ||
      end <= start ||
      end - start > MAX_PERFORMANCE_HISTORY_DAYS * DAY_MS ||
      !input.professionalId.trim() ||
      input.professionalId.length > 128 ||
      !input.contextKey.trim() ||
      input.contextKey.length > 128 ||
      !input.videoKeys.length ||
      input.videoKeys.length > MAX_PERFORMANCE_CANDIDATES ||
      input.videoKeys.some((key) => !key.trim() || key.length > 1024)
    )
      throw new Error("Invalid performance history query");
    const keys = new Set(input.videoKeys);
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
        });
        if (!activation) return null;
        const firstDay = Math.max(
          start,
          Math.floor(activation.activated_at.getTime() / DAY_MS) * DAY_MS,
        );
        const missingDays: Date[] = [];
        const coverage: { day: Date; capturedAt: Date }[] = [];
        const combined = new Map<string | null, Totals>();
        for (let timestamp = firstDay; timestamp < end; timestamp += DAY_MS) {
          const day = new Date(timestamp);
          const snapshot = await tx.distribution_performance_snapshot.findUnique({
            where: { activation_id_day: { activation_id: this.activationId, day } },
          });
          if (!snapshot) {
            missingDays.push(day);
            continue;
          }
          if (snapshot.format_version !== 1 || snapshot.captured_at.getTime() < timestamp + DAY_MS)
            throw new Error("Unsupported performance history snapshot");
          const rows = rowsSchema.parse(snapshot.metrics);
          const unique = new Set<string>();
          for (const row of rows) {
            const identity = JSON.stringify([row.professional_id, row.video_key, row.context_key]);
            if (unique.has(identity)) throw new Error("Duplicate performance history group");
            unique.add(identity);
            performanceCohort(row.context_key, validateTotals(row.totals));
            if (row.context_key !== input.contextKey) continue;
            if (keys.has(row.video_key) && row.professional_id !== input.professionalId) continue;
            const key = keys.has(row.video_key) ? row.video_key : null;
            combined.set(key, combine(combined.get(key), row.totals));
          }
          coverage.push({ day, capturedAt: snapshot.captured_at });
        }
        if (missingDays.length)
          return { status: "incomplete" as const, provisional: true as const, missingDays };
        const cohort = (key: string | null) => {
          const totals = combined.get(key);
          return {
            ...performanceCohort(input.contextKey, totals ? validateTotals(totals) : undefined),
            playback: {
              measuredOpportunities: totals?.playbackMeasured ?? 0,
              effectiveMs: totals?.effectiveMs ?? 0,
              retentionEffectiveMs: totals?.retentionEffectiveMs ?? 0,
              uniqueWatchedMs: totals?.uniqueWatchedMs ?? 0,
              durationMs: totals?.durationMs ?? 0,
              watchedFractionPpm: totals?.watchedFractionPpm ?? 0,
            },
          };
        };
        return {
          status: "complete" as const,
          provisional: true as const,
          coverage,
          from: new Date(Math.min(firstDay, end)),
          until: new Date(end),
          contextKey: input.contextKey,
          videos: new Map([...keys].map((key) => [key, cohort(key)])),
          reference: cohort(null),
        };
      },
      { isolationLevel: "RepeatableRead", timeout: 30000 },
    );
  }
}
