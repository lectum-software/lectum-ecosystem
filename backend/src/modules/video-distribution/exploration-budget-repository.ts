import { Prisma, type PrismaClient } from "@/external/generated/prisma/client";
import { chooseVideoPool, type ExplorationBudget } from "./exploration-policy";

export type ExplorationCounters = Pick<
  ExplorationBudget,
  "previousSelections" | "previousExplorations"
>;
export class ExplorationBudgetConflict extends Error {
  constructor() {
    super("Exploration selection changed");
  }
}
export type ExplorationChoice = ExplorationBudget & {
  professionalId: string;
  videoId: string;
  pool: ReturnType<typeof chooseVideoPool>;
};

function counters(row?: { selections: bigint; explorations: bigint }): ExplorationCounters {
  const result = {
    previousSelections: Number(row?.selections ?? 0n),
    previousExplorations: Number(row?.explorations ?? 0n),
  };
  chooseVideoPool({
    ...result,
    feedPosition: 4,
    hasConsolidatedVideo: true,
    hasUntestedVideo: true,
  });
  return result;
}

export class DistributionExplorationBudgets {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
  ) {}

  async read(professionalIds: readonly string[]) {
    const rows = await this.db.distribution_exploration_budget.findMany({
      where: { activation_id: this.activationId, professional_id: { in: [...professionalIds] } },
    });
    const result = new Map(professionalIds.map((id) => [id, counters()]));
    for (const row of rows) result.set(row.professional_id, counters(row));
    return result;
  }
}

// Called under the feed owner's lock. Locks remain held until state + budget commit.
// A stale selection is rejected before any state mutation; the caller reselects.
export async function prepareExplorationCommit(
  tx: Prisma.TransactionClient,
  activationId: string,
  choices: readonly ExplorationChoice[],
  members: readonly {
    professionalId: string;
    videoId: string;
    candidate?: { kind: string };
  }[],
  positionOffset: number,
) {
  const responseSlots = members
    .map((member, index) => ({ member, position: positionOffset + index + 1 }))
    .filter(({ member }) => member.candidate?.kind !== "presentation");
  if (
    choices.length !== responseSlots.length ||
    new Set(choices.map((choice) => choice.professionalId)).size !== choices.length ||
    choices.some(
      (choice, index) =>
        choice.professionalId !== responseSlots[index]?.member.professionalId ||
        choice.videoId !== responseSlots[index]?.member.videoId ||
        choice.feedPosition !== responseSlots[index]?.position ||
        choice.pool !== chooseVideoPool(choice) ||
        choice.pool === "unavailable",
    )
  )
    throw new Error("Invalid exploration selection");

  const counted = choices
    .filter((choice) => choice.feedPosition > 3 && choice.hasConsolidatedVideo)
    .sort((a, b) => a.professionalId.localeCompare(b.professionalId));
  for (const choice of counted) {
    await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(
      ${JSON.stringify([activationId, choice.professionalId])}, 477))`);
    const row = await tx.distribution_exploration_budget.findUnique({
      where: {
        activation_id_professional_id: {
          activation_id: activationId,
          professional_id: choice.professionalId,
        },
      },
    });
    const current = counters(row ?? undefined);
    if (
      current.previousSelections !== choice.previousSelections ||
      current.previousExplorations !== choice.previousExplorations
    )
      return null;
  }
  return async () => {
    for (const choice of counted) {
      const exploration = choice.pool === "exploration" ? 1n : 0n;
      await tx.distribution_exploration_budget.upsert({
        where: {
          activation_id_professional_id: {
            activation_id: activationId,
            professional_id: choice.professionalId,
          },
        },
        create: {
          activation_id: activationId,
          professional_id: choice.professionalId,
          selections: BigInt(choice.previousSelections) + 1n,
          explorations: BigInt(choice.previousExplorations) + exploration,
        },
        update: { selections: { increment: 1n }, explorations: { increment: exploration } },
      });
    }
  };
}
