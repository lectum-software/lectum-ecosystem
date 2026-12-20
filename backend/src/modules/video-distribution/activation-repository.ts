import { randomInt } from "node:crypto";
import type { PrismaClient } from "@/external/generated/prisma/client";

const ACTIVATION_ID = "global-v1";

export function shuffleInitialProfessionals(ids: readonly string[]): string[] {
  if (ids.some((id) => !id || id !== id.trim())) throw new Error("invalid_professional_id");
  const shuffled = [...new Set(ids)];
  for (let remaining = shuffled.length; remaining > 1; remaining -= 1) {
    const next = randomInt(remaining);
    [shuffled[remaining - 1], shuffled[next]] = [shuffled[next], shuffled[remaining - 1]];
  }
  return shuffled;
}

// Internal activation operation only. Caller must supply the server-validated
// eligible snapshot. Never run automatically on boot or expose to public clients.
export class DistributionActivationRepository {
  constructor(private readonly database: PrismaClient) {}

  async read() {
    return this.database.distribution_activation.findUnique({
      where: { id: ACTIVATION_ID },
      include: { positions: { orderBy: { position: "asc" } } },
    });
  }

  async initialize(eligibleProfessionalIds: readonly string[]) {
    if (!eligibleProfessionalIds.length) throw new Error("empty_distribution_activation");
    if (eligibleProfessionalIds.some((id) => !id || id !== id.trim())) {
      throw new Error("invalid_professional_id");
    }
    return this.database.$transaction(async (transaction) => {
      // The unique insert serializes competing activations. Positions and timestamp
      // become visible together; a failed position insert rolls everything back.
      const inserted = await transaction.distribution_activation.createMany({
        data: [{ id: ACTIVATION_ID }],
        skipDuplicates: true,
      });
      if (inserted.count === 1) {
        const ids = shuffleInitialProfessionals(eligibleProfessionalIds);
        await transaction.distribution_initial_position.createMany({
          data: ids.map((professionalId, position) => ({
            professional_id: professionalId,
            activation_id: ACTIVATION_ID,
            position,
          })),
        });
      }
      return transaction.distribution_activation.findUniqueOrThrow({
        where: { id: ACTIVATION_ID },
        include: { positions: { orderBy: { position: "asc" } } },
      });
    });
  }
}
