import type { PrismaClient } from "@/external/generated/prisma/client";
import { verifiedProfessionalProfileWhere } from "@/utils/subscription-entitlement";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";

// Inventory does not enroll anyone and does not require an activation record.
export class DistributionActivationInventory {
  constructor(private readonly db: PrismaClient) {}

  async read() {
    const catalog = new DistributionFeedCandidatesRepository(this.db);
    const professionalIds: string[] = [];
    let inspected = 0;
    let afterId: string | undefined;
    for (;;) {
      const rows = await this.db.user.findMany({
        where: {
          role: "psicologo",
          active: true,
          deleted: false,
          psychologist_profile: { is: { deleted: false, ...verifiedProfessionalProfileWhere() } },
          ...(afterId ? { id: { gt: afterId } } : {}),
        },
        select: { id: true },
        orderBy: { id: "asc" },
        take: 100,
      });
      for (const row of rows) {
        inspected++;
        let eligible = Boolean(await catalog.presentation(row.id));
        for (const kind of ["original", "response"] as const) {
          if (eligible) break;
          let cursor: string | undefined;
          do {
            const page = await catalog.page({ professionalId: row.id, kind, afterId: cursor });
            eligible = page.candidates.length > 0;
            cursor = page.nextAfterId ?? undefined;
          } while (!eligible && cursor !== undefined);
        }
        if (eligible) professionalIds.push(row.id);
      }
      if (rows.length < 100) break;
      afterId = rows.at(-1)!.id;
    }
    return { inspected, professionalIds };
  }
}
