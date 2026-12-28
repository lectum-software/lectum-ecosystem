import type { PrismaClient } from "@/external/generated/prisma/client";

// Internal only: callers must validate published, available videos and entitlement.
// An empty snapshot or missing activation never creates a new distribution cycle.
export class DistributionEnrollmentRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
  ) {}

  async enroll(eligibleProfessionalIds: readonly string[]): Promise<number> {
    if (eligibleProfessionalIds.some((id) => !id || id !== id.trim()))
      throw new Error("invalid_professional_id");
    const ids = [...new Set(eligibleProfessionalIds)];
    if (!ids.length) return 0;
    return this.db.$transaction(
      async (tx) => {
        // Same lock as result reconciliation: concurrent pages cannot assign the
        // same position, and an existing member never gets a fresh starting turn.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(409, 411)`;
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
        });
        if (!activation) return 0;
        const newcomers = await tx.user.findMany({
          where: {
            id: { in: ids },
            role: "psicologo",
            active: true,
            deleted: false,
            distribution_initial_position: { is: null },
          },
          select: { id: true },
          orderBy: { id: "asc" },
        });
        if (!newcomers.length) return 0;
        const last = await tx.distribution_initial_position.aggregate({
          where: { activation_id: this.activationId },
          _max: { position: true },
        });
        const start = (last._max.position ?? -1) + 1;
        const enteredAt = new Date(Math.max(Date.now(), activation.activated_at.getTime()));
        const inserted = await tx.distribution_initial_position.createMany({
          data: newcomers.map(({ id }, offset) => ({
            professional_id: id,
            activation_id: this.activationId,
            position: start + offset,
            entered_at: enteredAt,
          })),
        });
        return inserted.count;
      },
      { timeout: 15_000, maxWait: 15_000 },
    );
  }
}
