import { Prisma, type PrismaClient } from "@/external/generated/prisma/client";
import { assertRawPerformanceWindow } from "./raw-performance-window";
import type { ConversionEvidence } from "./video-evidence-policy";

export type ConversionCohort = ConversionEvidence & { qualifiedOpportunities: number };
// Technical query bound, not a portfolio or exploration allowance.
export const MAX_CONVERSION_CANDIDATES = 10_000;
type Aggregate = {
  video_key: string | null;
  qualified: bigint;
  opportunities: bigint;
  conversions: bigint;
};

const empty = (contextKey: string): ConversionCohort => ({
  contextKey,
  qualifiedOpportunities: 0,
  opportunities: 0,
  conversions: 0,
});

function cohort(contextKey: string, row: Aggregate): ConversionCohort {
  const qualifiedOpportunities = Number(row.qualified);
  const opportunities = Number(row.opportunities);
  const conversions = Number(row.conversions);
  if (
    ![qualifiedOpportunities, opportunities, conversions].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    ) ||
    qualifiedOpportunities > opportunities ||
    conversions > opportunities
  )
    throw new Error("Invalid conversion evidence totals");
  return { contextKey, qualifiedOpportunities, opportunities, conversions };
}

// Read-only cohorts, not durable rollups: raw events must not be deleted yet.
export class DistributionConversionEvidence {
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
      input.videoKeys.length > MAX_CONVERSION_CANDIDATES ||
      input.videoKeys.some((key) => !key.trim() || key.length > 1024) ||
      !Number.isFinite(input.from.getTime()) ||
      !Number.isFinite(input.until.getTime()) ||
      input.from >= input.until
    )
      throw new Error("Invalid conversion evidence query");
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
        // EXISTS prevents retries from multiplying a delivery. Only the ledger's
        // canonical first contact receives credit, including profile attribution.
        const rows = await tx.$queryRaw<Aggregate[]>(Prisma.sql`
          WITH evidence AS (
            SELECT e.video_key, e.professional_id, e.qualified,
              EXISTS (
                SELECT 1 FROM contact_requests c
                JOIN distribution_contact_results r ON r.source_contact_id = c.id
                LEFT JOIN users actor ON actor.id = r.actor_user_id
                WHERE c.distribution_exposure_id = e.id
                  AND c.psychologist_id = e.professional_id
                  AND r.professional_id = e.professional_id
                  AND r.activation_id = e.activation_id
                  AND c.distribution_confirmed AND NOT c.deleted
                  AND c.channel = 'whatsapp'
                  AND c.created_at >= e.issued_at AND c.created_at < ${input.until}
                  AND r.first_contact_at = c.created_at
                  AND (r.actor_user_id IS NULL OR actor.deleted = false)
              ) AS converted
            FROM distribution_video_exposures e
            WHERE e.activation_id = ${this.activationId}
              AND e.context_key = ${input.contextKey}
              AND e.issued_at >= ${from} AND e.issued_at < ${input.until}
              AND (e.video_key NOT IN (${Prisma.join(keys)})
                OR e.professional_id = ${input.professionalId})
          )
          SELECT CASE WHEN video_key IN (${Prisma.join(keys)}) THEN video_key ELSE NULL END AS video_key,
            COUNT(*) FILTER (WHERE qualified) AS qualified,
            COUNT(*) FILTER (WHERE qualified OR converted) AS opportunities,
            COUNT(*) FILTER (WHERE converted) AS conversions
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
