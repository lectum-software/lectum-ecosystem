import type { PrismaClient } from "@/external/generated/prisma/client";
import {
  assessQuickSkips,
  QUICK_SKIP_MIN_PASSAGES,
  QUICK_SKIP_MIN_VISITORS,
  QUICK_SKIP_WINDOW_MS,
} from "./quick-skip-policy";
import { assertRawPerformanceWindow } from "./raw-performance-window";

type Aggregate = {
  passages: bigint;
  visitors: bigint;
  skips: bigint;
  expected: number;
  contexts: bigint;
};

export class DistributionQuickSkipMonitoring {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly now = () => new Date(),
  ) {}

  async read(professionalId: string) {
    if (!professionalId.trim() || professionalId.length > 128)
      throw new Error("Invalid monitoring professional");
    const until = this.now();
    if (!Number.isFinite(until.getTime())) throw new Error("Invalid monitoring date");
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
          select: { activated_at: true },
        });
        const professional = await tx.user.findFirst({
          where: { id: professionalId, role: "psicologo", deleted: false },
          select: { id: true },
        });
        if (!activation || !professional || activation.activated_at >= until) return null;
        const from = new Date(
          Math.max(until.getTime() - QUICK_SKIP_WINDOW_MS, activation.activated_at.getTime()),
        );
        await assertRawPerformanceWindow(tx, this.activationId, from, until);
        const [row] = await tx.$queryRaw<Aggregate[]>`
        WITH measured AS (
          SELECT e.context_key, e.professional_id = ${professionalId} AS target,
            COALESCE('u:' || e.actor_user_id, 'u:' || claim.user_id, e.visitor_key) AS visitor,
            (NOT e.qualified AND e.retention_effective_ms < 2000
              AND e.unique_watched_ms < e.duration_ms) AS skipped
          FROM distribution_video_exposures e
          JOIN users professional ON professional.id = e.professional_id AND NOT professional.deleted
          LEFT JOIN distribution_visitor_claims claim ON claim.visitor_key = e.visitor_key
          LEFT JOIN users actor ON actor.id = COALESCE(e.actor_user_id, claim.user_id)
          WHERE e.activation_id = ${this.activationId}
            AND e.issued_at >= ${from} AND e.issued_at < ${until}
            AND e.closed_at >= e.issued_at AND e.closed_at < ${until}
            AND e.playback_reliable IS TRUE
            AND e.duration_ms > 0 AND e.unique_watched_ms > 0
            AND e.unique_watched_ms <= e.duration_ms AND e.retention_effective_ms > 0
            AND e.retention_tier IS NOT NULL
            AND (COALESCE(e.actor_user_id, claim.user_id) IS NULL OR actor.deleted = false)
            AND (e.actor_user_id IS NULL OR claim.user_id IS NULL OR e.actor_user_id = claim.user_id)
            AND e.context_key IN (
              SELECT own.context_key FROM distribution_video_exposures own
              WHERE own.activation_id = ${this.activationId} AND own.professional_id = ${professionalId}
                AND own.issued_at >= ${from} AND own.issued_at < ${until}
            )
        ), reference AS (
          SELECT context_key, COUNT(*) FILTER (WHERE skipped)::numeric / COUNT(*) AS rate
          FROM measured WHERE NOT target GROUP BY context_key
          HAVING COUNT(*) >= ${QUICK_SKIP_MIN_PASSAGES}
            AND COUNT(DISTINCT visitor) >= ${QUICK_SKIP_MIN_VISITORS}
            AND COUNT(*) FILTER (WHERE skipped) > 0
        ), compared AS (
          SELECT m.*, r.rate FROM measured m JOIN reference r USING (context_key) WHERE m.target
        )
        SELECT COUNT(*) AS passages, COUNT(DISTINCT visitor) AS visitors,
          COUNT(*) FILTER (WHERE skipped) AS skips,
          COALESCE(SUM(rate), 0)::double precision AS expected,
          COUNT(DISTINCT context_key) AS contexts
        FROM compared
      `;
        return {
          from,
          until,
          ...assessQuickSkips({
            passages: Number(row.passages),
            visitors: Number(row.visitors),
            skips: Number(row.skips),
            expectedSkips: row.expected,
            comparableContexts: Number(row.contexts),
          }),
        };
      },
      { isolationLevel: "RepeatableRead", timeout: 30000 },
    );
  }
}
