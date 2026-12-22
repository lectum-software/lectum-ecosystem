import { Prisma, type PrismaClient } from "@/external/generated/prisma/client";
import { assertRawPerformanceWindow } from "./raw-performance-window";

export const MAX_PROFILE_VISIT_CANDIDATES = 10_000;
export type ProfileVisitCohort = {
  contextKey: string;
  qualifiedOpportunities: number;
  opportunities: number;
  profileVisits: number;
};

type Aggregate = {
  video_key: string | null;
  qualified: bigint;
  opportunities: bigint;
  visits: bigint;
};

const empty = (contextKey: string): ProfileVisitCohort => ({
  contextKey,
  qualifiedOpportunities: 0,
  opportunities: 0,
  profileVisits: 0,
});

function cohort(contextKey: string, row: Aggregate): ProfileVisitCohort {
  const qualifiedOpportunities = Number(row.qualified);
  const opportunities = Number(row.opportunities);
  const profileVisits = Number(row.visits);
  if (
    ![qualifiedOpportunities, opportunities, profileVisits].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    ) ||
    qualifiedOpportunities > opportunities ||
    profileVisits > opportunities
  )
    throw new Error("Invalid profile visit evidence totals");
  return { contextKey, qualifiedOpportunities, opportunities, profileVisits };
}

// Internal read model only. Its action denominator is not a conversion cohort,
// and absent auxiliary signals must not be invented to build a composite score.
export class DistributionProfileVisitEvidence {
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
      input.videoKeys.length > MAX_PROFILE_VISIT_CANDIDATES ||
      input.videoKeys.some((key) => !key.trim() || key.length > 1024) ||
      !Number.isFinite(input.from.getTime()) ||
      !Number.isFinite(input.until.getTime()) ||
      input.from >= input.until
    )
      throw new Error("Invalid profile visit evidence query");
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
        // EXISTS gives one action per delivery, including distinct repeated entry
        // IDs. Server entry timestamps bound the evidence; replay cannot multiply it.
        const rows = await tx.$queryRaw<Aggregate[]>(Prisma.sql`
          WITH evidence AS (
            SELECT e.video_key, e.qualified,
              EXISTS (
                SELECT 1 FROM distribution_profile_entries p
                WHERE p.exposure_id = e.id
                  AND p.occurred_at >= e.issued_at AND p.occurred_at < ${input.until}
              ) AS visited
            FROM distribution_video_exposures e
            LEFT JOIN users actor ON actor.id = e.actor_user_id
            WHERE e.activation_id = ${this.activationId}
              AND e.context_key = ${input.contextKey}
              AND e.issued_at >= ${from} AND e.issued_at < ${input.until}
              AND (e.actor_user_id IS NULL OR actor.deleted = false)
              AND (e.video_key NOT IN (${Prisma.join(keys)})
                OR e.professional_id = ${input.professionalId})
          )
          SELECT CASE WHEN video_key IN (${Prisma.join(keys)}) THEN video_key ELSE NULL END AS video_key,
            COUNT(*) FILTER (WHERE qualified) AS qualified,
            COUNT(*) FILTER (WHERE qualified OR visited) AS opportunities,
            COUNT(*) FILTER (WHERE visited) AS visits
          FROM evidence
          GROUP BY 1
        `);
        const videos = new Map(keys.map((key) => [key, empty(input.contextKey)]));
        let reference = empty(input.contextKey);
        for (const row of rows) {
          const value = cohort(input.contextKey, row);
          if (row.video_key === null) reference = value;
          else videos.set(row.video_key, value);
        }
        return { contextKey: input.contextKey, videos, reference };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
