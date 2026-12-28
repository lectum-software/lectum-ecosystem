import { Prisma, type PrismaClient } from "@/external/generated/prisma/client";
import { EXPOSURE_RETENTION_MS } from "./exposure-retention-policy";
import { PERFORMANCE_DAY_MS } from "./performance-day-lock";
import {
  DistributionPerformanceSnapshots,
  MAX_FINALIZED_DAY_EXPOSURES,
} from "./performance-snapshot-repository";

export function performanceRetentionEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.VIDEO_DISTRIBUTION_RETENTION_ENABLED === "true" &&
    env.VIDEO_DISTRIBUTION_RESULTS_ENABLED === "true"
  );
}

export class DistributionPerformanceRetention {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly enabled = performanceRetentionEnabled,
  ) {}

  // Read-only inventory: no activation creation, identifiers or visitor detail in the result.
  async inspectNext() {
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
          select: { activated_at: true },
        });
        if (!activation) return { status: "inactive" as const };
        const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
        if (now.getTime() - activation.activated_at.getTime() > 36525 * PERFORMANCE_DAY_MS)
          throw new Error("Performance inventory range exceeds safe limit");
        const days = await tx.$queryRaw<{ day: Date }[]>(Prisma.sql`
        SELECT candidate AS day FROM generate_series(
          date_trunc('day', ${activation.activated_at}::timestamp),
          date_trunc('day', ${now}::timestamp - ${EXPOSURE_RETENTION_MS}::bigint * interval '1 millisecond') - interval '1 day',
          interval '1 day'
        ) AS candidate
        WHERE NOT EXISTS (SELECT 1 FROM distribution_performance_snapshots s
          WHERE s.activation_id = ${this.activationId} AND s.day = candidate AND s.format_version = 2)
        ORDER BY candidate LIMIT 1
      `);
        if (!days.length) return { status: "waiting" as const };
        const day = days[0].day;
        const where = {
          activation_id: this.activationId,
          issued_at: {
            gte: new Date(Math.max(day.getTime(), activation.activated_at.getTime())),
            lt: new Date(day.getTime() + PERFORMANCE_DAY_MS),
          },
        };
        const rows = await tx.distribution_video_exposure.findMany({
          where,
          select: { id: true },
          take: MAX_FINALIZED_DAY_EXPOSURES + 1,
        });
        const pending = await tx.contact_request.findFirst({
          where: {
            distribution_exposure: { is: where },
            deleted: false,
            channel: "whatsapp",
            distribution_confirmed: true,
            distribution_processed_at: null,
          },
          select: { id: true },
        });
        const snapshot = await tx.distribution_performance_snapshot.findUnique({
          where: { activation_id_day: { activation_id: this.activationId, day } },
          select: { format_version: true },
        });
        const reason =
          snapshot && snapshot.format_version !== 1
            ? "unsupported_snapshot"
            : rows.length > MAX_FINALIZED_DAY_EXPOSURES
              ? "capacity"
              : pending
                ? "pending_contacts"
                : null;
        return {
          status: reason ? ("blocked" as const) : ("ready" as const),
          day,
          exposures: Math.min(rows.length, MAX_FINALIZED_DAY_EXPOSURES),
          countCapped: rows.length > MAX_FINALIZED_DAY_EXPOSURES,
          reason,
        };
      },
      { isolationLevel: "RepeatableRead", timeout: 30000 },
    );
  }

  async runOne() {
    if (!this.enabled()) return { status: "disabled" as const };
    const inventory = await this.inspectNext();
    if (inventory.status !== "ready") return inventory;
    if (!this.enabled()) return { status: "disabled" as const };
    // Finalizer repeats every safety check under the exclusive day lock.
    const snapshot = await new DistributionPerformanceSnapshots(
      this.db,
      this.activationId,
    ).finalize(inventory.day);
    return snapshot
      ? { status: "finalized" as const, day: snapshot.day }
      : { status: "inactive" as const };
  }
}
