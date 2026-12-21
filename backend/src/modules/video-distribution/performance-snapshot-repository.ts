import { Prisma, type PrismaClient } from "@/external/generated/prisma/client";

const DAY_MS = 86_400_000;
export const MAX_DAILY_PERFORMANCE_GROUPS = 10_000;

type SnapshotRow = {
  professional_id: string;
  video_key: string;
  context_key: string;
  totals: Record<string, unknown>;
};

// Revisable summaries only. Their existence never authorizes raw-event deletion.
export class DistributionPerformanceSnapshots {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
  ) {}

  async capture(day: Date) {
    const start = day.getTime();
    if (!Number.isFinite(start) || start % DAY_MS !== 0)
      throw new Error("Expected a UTC day boundary");
    const end = new Date(start + DAY_MS);
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.$queryRaw<{ activated_at: Date }[]>(Prisma.sql`
          SELECT activated_at FROM distribution_activations
          WHERE id = ${this.activationId} FOR NO KEY UPDATE
        `);
        if (!activation.length) return null;
        const [{ captured_at: capturedAt }] = await tx.$queryRaw<{ captured_at: Date }[]>(
          Prisma.sql`SELECT clock_timestamp() AS captured_at`,
        );
        if (end > capturedAt || end <= activation[0].activated_at)
          throw new Error("Expected a completed day after activation");
        const from = new Date(Math.max(start, activation[0].activated_at.getTime()));
        const rows = await tx.$queryRaw<SnapshotRow[]>(Prisma.sql`
          WITH evidence AS (
            SELECT e.*,
              e.duration_ms > 0 AND e.unique_watched_ms >= 0
                AND e.unique_watched_ms <= e.duration_ms
                AND e.retention_effective_ms >= 0
                AND e.retention_tier IN (0,25,50,75,100) AS measured,
              EXISTS (
                SELECT 1 FROM contact_requests c
                JOIN distribution_contact_results r ON r.source_contact_id = c.id
                LEFT JOIN users actor ON actor.id = r.actor_user_id
                WHERE c.distribution_exposure_id = e.id
                  AND c.psychologist_id = e.professional_id
                  AND r.professional_id = e.professional_id
                  AND r.activation_id = e.activation_id
                  AND c.distribution_confirmed AND NOT c.deleted AND c.channel = 'whatsapp'
                  AND c.created_at >= e.issued_at AND c.created_at < ${capturedAt}
                  AND r.first_contact_at = c.created_at
                  AND (r.actor_user_id IS NULL OR actor.deleted = false)
              ) AS converted,
              EXISTS (
                SELECT 1 FROM distribution_profile_entries p WHERE p.exposure_id = e.id
                  AND p.occurred_at >= e.issued_at AND p.occurred_at < ${capturedAt}
              ) AS visited,
              COALESCE(a.useful, false) AS useful, COALESCE(a.saved, false) AS saved,
              COALESCE(a.shared, false) AS shared, COALESCE(a.favorited, false) AS favorited
            FROM distribution_video_exposures e
            LEFT JOIN users actor ON actor.id = e.actor_user_id
            LEFT JOIN LATERAL (
              SELECT BOOL_OR(action = 'useful') AS useful, BOOL_OR(action = 'save') AS saved,
                BOOL_OR(action = 'share') AS shared,
                BOOL_OR(action = 'favoriteProfessional') AS favorited
              FROM distribution_video_actions
              WHERE exposure_id = e.id
                AND occurred_at >= e.issued_at AND occurred_at < ${capturedAt}
            ) a ON true
            WHERE e.activation_id = ${this.activationId}
              AND e.issued_at >= ${from} AND e.issued_at < ${end}
              AND (e.actor_user_id IS NULL OR actor.deleted = false)
          )
          SELECT professional_id, video_key, context_key,
            jsonb_build_object(
              'deliveries', COUNT(*),
              'qualified', COUNT(*) FILTER (WHERE qualified),
              'opportunities', COUNT(*) FILTER (WHERE qualified OR converted OR visited OR useful OR saved OR shared OR favorited),
              'conversions', COUNT(*) FILTER (WHERE converted),
              'visits', COUNT(*) FILTER (WHERE visited),
              'useful', COUNT(*) FILTER (WHERE useful),
              'saves', COUNT(*) FILTER (WHERE saved),
              'shares', COUNT(*) FILTER (WHERE shared),
              'favorites', COUNT(*) FILTER (WHERE favorited),
              'measured', COUNT(*) FILTER (WHERE qualified AND retention_tier IS NOT NULL),
              'tier25', COUNT(*) FILTER (WHERE qualified AND retention_tier = 25),
              'tier50', COUNT(*) FILTER (WHERE qualified AND retention_tier = 50),
              'tier75', COUNT(*) FILTER (WHERE qualified AND retention_tier = 75),
              'tier100', COUNT(*) FILTER (WHERE qualified AND retention_tier = 100),
              'playbackMeasured', COUNT(*) FILTER (WHERE measured),
              'effectiveMs', COALESCE(SUM(effective_ms::bigint), 0),
              'retentionEffectiveMs', COALESCE(SUM(retention_effective_ms::bigint) FILTER (WHERE measured), 0),
              'uniqueWatchedMs', COALESCE(SUM(unique_watched_ms::bigint) FILTER (WHERE measured), 0),
              'durationMs', COALESCE(SUM(duration_ms::bigint) FILTER (WHERE measured), 0),
              'watchedFractionPpm', COALESCE(SUM(ROUND(unique_watched_ms::numeric * 1000000 / NULLIF(duration_ms, 0))) FILTER (WHERE measured), 0)
            ) AS totals
          FROM evidence GROUP BY professional_id, video_key, context_key
          ORDER BY professional_id, video_key, context_key
          LIMIT ${MAX_DAILY_PERFORMANCE_GROUPS + 1}
        `);
        if (rows.length > MAX_DAILY_PERFORMANCE_GROUPS)
          throw new Error("Daily performance snapshot exceeds safe limit");
        for (const row of rows)
          for (const total of Object.values(row.totals))
            if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0)
              throw new Error("Invalid daily performance total");
        const metrics = rows as Prisma.InputJsonValue;
        return tx.distribution_performance_snapshot.upsert({
          where: { activation_id_day: { activation_id: this.activationId, day } },
          create: { activation_id: this.activationId, day, captured_at: capturedAt, metrics },
          update: { captured_at: capturedAt, format_version: 1, metrics },
        });
      },
      { isolationLevel: "RepeatableRead", timeout: 30_000 },
    );
  }
}
