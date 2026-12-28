import { Prisma, type PrismaClient } from "@/external/generated/prisma/client";
import { assertRawPerformanceWindow } from "./raw-performance-window";
import { smoothContextualConversion } from "./video-evidence-policy";
import { auxiliaryInterestRate } from "./video-interest-policy";
import type { VideoPerformanceEvidence } from "./video-ranking-policy";

export const MAX_PERFORMANCE_CANDIDATES = 10_000;
export type PerformanceCohort = VideoPerformanceEvidence & {
  qualifiedOpportunities: number;
  measuredRetentionOpportunities: number;
  unknownRetentionOpportunities: number;
};
export type PerformanceAggregate = {
  video_key: string | null;
  qualified: bigint;
  opportunities: bigint;
  conversions: bigint;
  visits: bigint;
  useful: bigint;
  saves: bigint;
  shares: bigint;
  favorites: bigint;
  measured: bigint;
  tier25: bigint;
  tier50: bigint;
  tier75: bigint;
  tier100: bigint;
};

export function performanceCohort(
  contextKey: string,
  row?: PerformanceAggregate,
): PerformanceCohort {
  const count = (key: Exclude<keyof PerformanceAggregate, "video_key">) => {
    const value = Number(row?.[key] ?? 0);
    if (!Number.isSafeInteger(value) || value < 0)
      throw new Error("Invalid performance evidence totals");
    return value;
  };
  const opportunities = count("opportunities");
  const qualifiedOpportunities = count("qualified");
  const measuredRetentionOpportunities = count("measured");
  if (
    qualifiedOpportunities > opportunities ||
    measuredRetentionOpportunities > qualifiedOpportunities
  )
    throw new Error("Invalid performance evidence totals");
  const result: PerformanceCohort = {
    qualifiedOpportunities,
    measuredRetentionOpportunities,
    unknownRetentionOpportunities: qualifiedOpportunities - measuredRetentionOpportunities,
    conversion: { contextKey, opportunities, conversions: count("conversions") },
    interest: {
      contextKey,
      opportunities,
      actions: {
        useful: count("useful"),
        save: count("saves"),
        share: count("shares"),
        profileVisit: count("visits"),
        favoriteProfessional: count("favorites"),
      },
      retention: {
        25: count("tier25"),
        50: count("tier50"),
        75: count("tier75"),
        100: count("tier100"),
      },
    },
  };
  if (
    Object.values(result.interest.retention).reduce((a, b) => a + b, 0) >
    measuredRetentionOpportunities
  )
    throw new Error("Invalid performance retention totals");
  auxiliaryInterestRate(result.interest);
  smoothContextualConversion(result.conversion, result.conversion);
  return result;
}

// Read-only snapshot, not a durable rollup. Never sum independent denominators.
export class DistributionPerformanceEvidence {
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
      input.videoKeys.length > MAX_PERFORMANCE_CANDIDATES ||
      input.videoKeys.some((key) => !key.trim() || key.length > 1024) ||
      !Number.isFinite(input.from.getTime()) ||
      !Number.isFinite(input.until.getTime()) ||
      input.from >= input.until
    )
      throw new Error("Invalid performance evidence query");
    const keys = [...new Set(input.videoKeys)];
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
          select: { activated_at: true },
        });
        if (!activation) return null;
        const from = new Date(Math.max(input.from.getTime(), activation.activated_at.getTime()));
        await assertRawPerformanceWindow(tx, this.activationId, from, input.until);
        const rows = await tx.$queryRaw<PerformanceAggregate[]>(Prisma.sql`
        WITH evidence AS (
          SELECT e.video_key, e.qualified, e.retention_tier,
            EXISTS (
              SELECT 1 FROM contact_requests c
              JOIN distribution_contact_results r ON r.source_contact_id = c.id
              LEFT JOIN users contact_actor ON contact_actor.id = r.actor_user_id
              WHERE c.distribution_exposure_id = e.id
                AND c.psychologist_id = e.professional_id AND r.professional_id = e.professional_id
                AND r.activation_id = e.activation_id
                AND c.distribution_confirmed AND NOT c.deleted AND c.channel = 'whatsapp'
                AND c.created_at >= e.issued_at AND c.created_at < ${input.until}
                AND r.first_contact_at = c.created_at
                AND (r.actor_user_id IS NULL OR contact_actor.deleted = false)
            ) AS converted,
            EXISTS (
              SELECT 1 FROM distribution_profile_entries p
              WHERE p.exposure_id = e.id
                AND p.occurred_at >= e.issued_at AND p.occurred_at < ${input.until}
            ) AS visited,
            COALESCE(a.useful, false) AS useful, COALESCE(a.saved, false) AS saved,
            COALESCE(a.shared, false) AS shared, COALESCE(a.favorited, false) AS favorited
          FROM distribution_video_exposures e
          LEFT JOIN users actor ON actor.id = e.actor_user_id
          LEFT JOIN LATERAL (
            SELECT BOOL_OR(action = 'useful') AS useful, BOOL_OR(action = 'save') AS saved,
              BOOL_OR(action = 'share') AS shared, BOOL_OR(action = 'favoriteProfessional') AS favorited
            FROM distribution_video_actions
            WHERE exposure_id = e.id AND occurred_at >= e.issued_at AND occurred_at < ${input.until}
          ) a ON true
          WHERE e.activation_id = ${this.activationId} AND e.context_key = ${input.contextKey}
            AND e.issued_at >= ${from} AND e.issued_at < ${input.until}
            AND (e.actor_user_id IS NULL OR actor.deleted = false)
            AND (e.video_key NOT IN (${Prisma.join(keys)}) OR e.professional_id = ${input.professionalId})
        )
        SELECT CASE WHEN video_key IN (${Prisma.join(keys)}) THEN video_key ELSE NULL END AS video_key,
          COUNT(*) FILTER (WHERE qualified) AS qualified,
          COUNT(*) FILTER (WHERE qualified OR converted OR visited OR useful OR saved OR shared OR favorited) AS opportunities,
          COUNT(*) FILTER (WHERE converted) AS conversions, COUNT(*) FILTER (WHERE visited) AS visits,
          COUNT(*) FILTER (WHERE useful) AS useful, COUNT(*) FILTER (WHERE saved) AS saves,
          COUNT(*) FILTER (WHERE shared) AS shares, COUNT(*) FILTER (WHERE favorited) AS favorites,
          COUNT(*) FILTER (WHERE qualified AND retention_tier IS NOT NULL) AS measured,
          COUNT(*) FILTER (WHERE qualified AND retention_tier = 25) AS tier25,
          COUNT(*) FILTER (WHERE qualified AND retention_tier = 50) AS tier50,
          COUNT(*) FILTER (WHERE qualified AND retention_tier = 75) AS tier75,
          COUNT(*) FILTER (WHERE qualified AND retention_tier = 100) AS tier100
        FROM evidence GROUP BY 1
      `);
        const videos = new Map(keys.map((key) => [key, performanceCohort(input.contextKey)]));
        let reference = performanceCohort(input.contextKey);
        for (const row of rows) {
          const value = performanceCohort(input.contextKey, row);
          if (row.video_key === null) reference = value;
          else videos.set(row.video_key, value);
        }
        return { contextKey: input.contextKey, videos, reference };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
