import type { PrismaClient } from "@/external/generated/prisma/client";
import { verifiedProfessionalProfileWhere } from "@/utils/subscription-entitlement";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";

/** Resolves the server pool, not queue order. A page can be empty and still have a cursor. */
export class DistributionFeedProfessionalsRepository {
  private readonly catalog: DistributionFeedCandidatesRepository;

  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
  ) {
    this.catalog = new DistributionFeedCandidatesRepository(db);
  }

  async page(input: { communitySlug?: string; afterPosition?: number; limit?: number } = {}) {
    const limit = input.limit ?? 50;
    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      (input.afterPosition !== undefined &&
        (!Number.isSafeInteger(input.afterPosition) || input.afterPosition < 0)) ||
      (input.communitySlug !== undefined && !input.communitySlug.trim())
    )
      throw new Error("invalid_feed_professionals_page");
    const rows = await this.db.distribution_initial_position.findMany({
      where: {
        activation_id: this.activationId,
        ...(input.afterPosition !== undefined ? { position: { gt: input.afterPosition } } : {}),
        professional: {
          active: true,
          deleted: false,
          role: "psicologo",
          psychologist_profile: { is: { deleted: false, ...verifiedProfessionalProfileWhere() } },
        },
      },
      orderBy: { position: "asc" },
      take: limit + 1,
      select: { professional_id: true, position: true },
    });
    const professionalIds: string[] = [];
    for (const row of rows.slice(0, limit)) {
      if (await this.hasVideo(row.professional_id, input.communitySlug))
        professionalIds.push(row.professional_id);
    }
    return {
      professionalIds,
      nextAfterPosition: rows.length > limit ? rows[limit - 1].position : null,
    };
  }

  async list(communitySlug?: string): Promise<string[]> {
    const ids: string[] = [];
    let afterPosition: number | undefined;
    do {
      const page = await this.page({ communitySlug, afterPosition });
      ids.push(...page.professionalIds);
      afterPosition = page.nextAfterPosition ?? undefined;
    } while (afterPosition !== undefined);
    return ids;
  }

  private async hasVideo(professionalId: string, communitySlug?: string) {
    for (const kind of ["original", "response"] as const) {
      let afterId: string | undefined;
      do {
        const page = await this.catalog.page({ professionalId, communitySlug, kind, afterId });
        if (page.candidates.length) return true;
        afterId = page.nextAfterId ?? undefined;
      } while (afterId !== undefined);
    }
    return false;
  }
}
