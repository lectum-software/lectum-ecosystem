import { z } from "zod";
import { type PerformanceAggregate, performanceCohort } from "./performance-evidence-repository";

export const MAX_DAILY_PERFORMANCE_GROUPS = 10_000;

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
export type Totals = z.infer<typeof totalsSchema>;

export function validateTotals(totals: Totals) {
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

export function parsePerformanceSnapshot(metrics: unknown) {
  const rows = rowsSchema.parse(metrics);
  const unique = new Set<string>();
  for (const row of rows) {
    const identity = JSON.stringify([row.professional_id, row.video_key, row.context_key]);
    if (unique.has(identity)) throw new Error("Duplicate performance history group");
    unique.add(identity);
    performanceCohort(row.context_key, validateTotals(row.totals));
  }
  return rows;
}
