import type { PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";

// Identity and permission must come from the server's authenticated/verified context.
export type DistributionViewer = {
  userId: string | null;
  visitorKey: string | null;
  measurementAllowed: boolean;
};

export class ContactedProfessionalsRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
  ) {}

  async list(viewer: DistributionViewer, candidateIds: readonly string[]) {
    const empty = { permitted: false, professionalIds: new Set<string>() };
    if (!viewer.measurementAllowed) return empty;
    if (!viewer.userId && !viewer.visitorKey) return empty;
    if (viewer.userId) {
      const actor = await this.db.user.findFirst({
        where: { id: viewer.userId, active: true, deleted: false },
        select: { id: true },
      });
      if (!actor || !(await this.mayMeasure(actor.id))) return empty;
    }
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
        });
        if (!activation) return empty;
        const guestKey = viewer.visitorKey ? `v:${viewer.visitorKey}` : null;
        // Do not reveal an account's history to someone using its logged-out browser.
        if (!viewer.userId && guestKey) {
          const claim = await tx.distribution_visitor_claim.findUnique({
            where: { visitor_key: guestKey },
            select: { user_id: true },
          });
          if (claim) return empty;
        }
        const visitorKey = viewer.userId ? `u:${viewer.userId}` : guestKey!;
        const professionals = [...new Set(candidateIds)].filter((id) => id !== viewer.userId);
        const results = await tx.distribution_contact_result.findMany({
          where: {
            activation_id: this.activationId,
            visitor_key: visitorKey,
            professional_id: { in: professionals },
          },
          select: { professional_id: true },
        });
        // A confirmed departure applies immediately, even before the worker catches up.
        const pending = await tx.contact_request.findMany({
          where: {
            deleted: false,
            channel: "whatsapp",
            distribution_confirmed: true,
            distribution_processed_at: null,
            createdAt: { gte: activation.activated_at },
            psychologist_id: { in: professionals },
            ...(viewer.userId
              ? { user_id: viewer.userId }
              : { user_id: null, visitor_key: viewer.visitorKey }),
          },
          select: { psychologist_id: true },
          distinct: ["psychologist_id"],
        });
        return {
          permitted: true,
          professionalIds: new Set([
            ...results.map((row) => row.professional_id),
            ...pending.map((row) => row.psychologist_id),
          ]),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
