import type { PrismaClient } from "@/external/generated/prisma/client";
import { assessLowConversion, LOW_CONVERSION_WINDOW_MS } from "./low-conversion-policy";
import { assertRawPerformanceWindow } from "./raw-performance-window";

type Row = {
  context_key: string;
  target: boolean;
  qualified: bigint;
  opportunities: bigint;
  conversions: bigint;
};

export class DistributionLowConversionMonitoring {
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
          Math.max(until.getTime() - LOW_CONVERSION_WINDOW_MS, activation.activated_at.getTime()),
        );
        await assertRawPerformanceWindow(tx, this.activationId, from, until);
        const rows = await tx.$queryRaw<Row[]>`
        WITH evidence AS (
          SELECT e.professional_id, e.context_key, e.qualified,
            EXISTS (
              SELECT 1 FROM contact_requests c
              JOIN distribution_contact_results r ON r.source_contact_id = c.id
              LEFT JOIN users actor ON actor.id = r.actor_user_id
              WHERE c.distribution_exposure_id = e.id
                AND c.psychologist_id = e.professional_id AND r.professional_id = e.professional_id
                AND r.activation_id = e.activation_id AND r.first_contact_at = c.created_at
                AND c.distribution_confirmed AND NOT c.deleted AND c.channel = 'whatsapp'
                AND c.created_at >= e.issued_at AND c.created_at < ${until}
                AND (r.actor_user_id IS NULL OR actor.deleted = false)
            ) AS converted
          FROM distribution_video_exposures e
          JOIN users professional ON professional.id = e.professional_id AND NOT professional.deleted
          LEFT JOIN users visitor ON visitor.id = e.actor_user_id
          WHERE e.activation_id = ${this.activationId}
            AND e.issued_at >= ${from} AND e.issued_at < ${until}
            AND (e.actor_user_id IS NULL OR visitor.deleted = false)
            AND e.context_key IN (
              SELECT own.context_key FROM distribution_video_exposures own
              WHERE own.activation_id = ${this.activationId} AND own.professional_id = ${professionalId}
                AND own.issued_at >= ${from} AND own.issued_at < ${until}
            )
        )
        SELECT context_key, professional_id = ${professionalId} AS target,
          COUNT(*) FILTER (WHERE qualified) AS qualified,
          COUNT(*) FILTER (WHERE qualified OR converted) AS opportunities,
          COUNT(*) FILTER (WHERE converted) AS conversions
        FROM evidence GROUP BY 1, 2 ORDER BY 1, 2 LIMIT 10001
      `;
        if (rows.length > 10000) throw new Error("Monitoring context capacity exceeded");
        const reference = new Map(
          rows.filter((row) => !row.target).map((row) => [row.context_key, row]),
        );
        const global = await tx.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*) AS count FROM distribution_contact_results r
        JOIN contact_requests c ON c.id = r.source_contact_id
        LEFT JOIN users actor ON actor.id = r.actor_user_id
        WHERE r.activation_id = ${this.activationId} AND r.professional_id = ${professionalId}
          AND r.first_contact_at >= ${from} AND r.first_contact_at < ${until}
          AND r.first_contact_at = c.created_at AND c.psychologist_id = r.professional_id
          AND c.distribution_confirmed AND NOT c.deleted AND c.channel = 'whatsapp'
          AND (r.actor_user_id IS NULL OR actor.deleted = false)
      `;
        const cohorts = rows
          .filter((row) => row.target)
          .map((row) => ({
            contextKey: row.context_key,
            qualified: Number(row.qualified),
            opportunities: Number(row.opportunities),
            conversions: Number(row.conversions),
            referenceOpportunities: Number(reference.get(row.context_key)?.opportunities ?? 0),
            referenceConversions: Number(reference.get(row.context_key)?.conversions ?? 0),
          }));
        return { from, until, ...assessLowConversion(cohorts, Number(global[0].count)) };
      },
      { isolationLevel: "RepeatableRead", timeout: 30000 },
    );
  }
}
