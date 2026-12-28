import { createHash, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { FeedRepository } from "../repositories/FeedRepository";
import { localTimestamp } from "./analytics";
import { projectFeedMetrics } from "./feed-metrics";
export const DAILY_DEFINITION =
  "muse-daily-v1;delivery_cohort;observations_at_snapshot;not_final_events";
export function dailyWindow(day: string, now: Date) {
  const start = new Date(`${day}T00:00:00-03:00`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(start.getTime()) ||
    localTimestamp(start).slice(0, 10) !== day
  )
    throw new Error("daily_invalid_day");
  const end = new Date(start.getTime() + 86400000);
  const today = localTimestamp(now).slice(0, 10);
  if (day >= today || now.getTime() - end.getTime() >= 28 * 86400000)
    throw new Error("daily_requires_closed_recent_day");
  return { start, end, to: localTimestamp(end).slice(0, 10) };
}
export function dailyRetentionDays() {
  const value = Number(process.env.MUSE_DAILY_RETENTION_DAYS);
  if (!Number.isInteger(value) || value < 31 || value > 730)
    throw new Error("daily_retention_approval_required");
  return value;
}
// Explicit operation only; never scheduled or invoked by GET.
export async function prepareDailyRollup(
  db: PrismaClient,
  day: string,
  apply = false,
  now = new Date(),
) {
  const window = dailyWindow(day, now);
  if (apply && process.env.MUSE_DAILY_ROLLUP_ENABLED !== "true") throw new Error("daily_disabled");
  const days = apply ? dailyRetentionDays() : null;
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = '10s'`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(506, hashtext(${day}))`;
      const expired = await tx.muse_video_delivery.count({
        where: { delivered_at: { gte: window.start, lt: window.end }, expires_at: { lte: now } },
      });
      if (expired) throw new Error("daily_source_expired");
      const repo = new FeedRepository();
      const snapshots: Prisma.muse_daily_rollupCreateManyInput[] = [];
      let after: string | null = null;
      let deliveries = 0;
      for (let page = 0; page < 20; page++) {
        const result = await repo.readInTransaction(
          tx,
          { from: day, to: window.to, limit: 5 },
          "video",
          now.toISOString(),
          after,
        );
        for (const item of result.items) {
          const groups = new Map<string, typeof item.rows>();
          for (const row of item.rows) {
            const dimensions = [
              row.video,
              row.professional,
              row.surface,
              row.community_slug,
              row.policy_version,
              row.algorithm_version,
            ];
            const key = JSON.stringify(dimensions);
            const rows = groups.get(key) ?? [];
            rows.push(row);
            groups.set(key, rows);
          }
          for (const [key, rows] of groups) {
            const row = rows[0];
            snapshots.push({
              id: `${day}:${createHash("sha256").update(key).digest("hex")}`,
              day,
              video_code: row.video,
              professional_id: row.professional,
              surface: row.surface,
              community: row.community_slug,
              policy_version: row.policy_version,
              algorithm_version: row.algorithm_version,
              summary: projectFeedMetrics(rows) as Prisma.InputJsonValue,
            });
            deliveries += rows.length;
          }
        }
        if (!result.more) break;
        if (page === 19) throw new Error("daily_batch_limit");
        after = result.items.at(-1)!.id;
      }
      if (snapshots.length > 1000) throw new Error("daily_batch_limit");
      const previous = await tx.muse_daily_run.findUnique({ where: { day } });
      if (previous && deliveries < previous.deliveries) throw new Error("daily_source_shrank");
      if (apply) {
        await tx.muse_daily_run.upsert({
          where: { day },
          create: {
            day,
            revision: randomUUID(),
            observed_at: now,
            expires_at: new Date(window.end.getTime() + days! * 86400000),
            groups: snapshots.length,
            deliveries,
            definition: DAILY_DEFINITION,
          },
          update: {
            revision: randomUUID(),
            observed_at: now,
            expires_at: new Date(window.end.getTime() + days! * 86400000),
            groups: snapshots.length,
            deliveries,
            definition: DAILY_DEFINITION,
          },
        });
        await tx.muse_daily_rollup.deleteMany({ where: { day } });
        if (snapshots.length) await tx.muse_daily_rollup.createMany({ data: snapshots });
      }
      return {
        dry_run: !apply,
        day,
        groups: snapshots.length,
        deliveries,
        observed_at: now.toISOString(),
        retention_days: days,
        coverage: "persisted_evidence_only;absence_is_not_zero_traffic;late_events_require_refresh",
      };
    },
    { isolationLevel: "RepeatableRead", timeout: 60000, maxWait: 1000 },
  );
}
export async function purgeDailyRollups(db: PrismaClient, apply = false, now = new Date()) {
  if (apply && process.env.MUSE_DAILY_RETENTION_ENABLED !== "true")
    throw new Error("daily_retention_disabled");
  return db.$transaction(async (tx) => {
    const rows = await tx.muse_daily_run.findMany({
      where: { expires_at: { lte: now } },
      take: 31,
      orderBy: { day: "asc" },
      select: { day: true },
    });
    const result = apply
      ? await tx.muse_daily_run.deleteMany({
          where: { day: { in: rows.map((r) => r.day) }, expires_at: { lte: now } },
        })
      : null;
    return { dry_run: !apply, eligible_in_batch: rows.length, deleted: result?.count ?? 0 };
  });
}
