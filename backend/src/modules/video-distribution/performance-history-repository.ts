import type { PrismaClient } from "@/external/generated/prisma/client";
import { EXPOSURE_RETENTION_MS } from "./exposure-retention-policy";
import { MAX_PERFORMANCE_CANDIDATES, performanceCohort } from "./performance-evidence-repository";
import {
  parsePerformanceSnapshot,
  type Totals,
  validateTotals,
} from "./performance-snapshot-schema";

const DAY_MS = 86_400_000;
export const MAX_PERFORMANCE_HISTORY_DAYS = 31;
function combine(previous: Totals | undefined, next: Totals): Totals {
  const combined = { ...next };
  for (const key of Object.keys(next) as (keyof Totals)[]) {
    const value = next[key] + (previous?.[key] ?? 0);
    if (!Number.isSafeInteger(value)) throw new Error("Historical performance total overflow");
    combined[key] = value;
  }
  return combined;
}

// Closed history is point-in-time reporting; the live lifetime-contact ledger remains separate.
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
        let provisional = false;
        for (let timestamp = firstDay; timestamp < end; timestamp += DAY_MS) {
          const day = new Date(timestamp);
          const snapshot = await tx.distribution_performance_snapshot.findUnique({
            where: { activation_id_day: { activation_id: this.activationId, day } },
          });
          if (!snapshot) {
            missingDays.push(day);
            continue;
          }
          if (
            ![1, 2].includes(snapshot.format_version) ||
            snapshot.captured_at.getTime() <
              timestamp + DAY_MS + (snapshot.format_version === 2 ? EXPOSURE_RETENTION_MS : 0)
          )
            throw new Error("Unsupported performance history snapshot");
          provisional ||= snapshot.format_version === 1;
          const rows = parsePerformanceSnapshot(snapshot.metrics);
          for (const row of rows) {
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
          provisional,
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
