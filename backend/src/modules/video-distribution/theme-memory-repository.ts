import type {
  distribution_video_exposure,
  Prisma,
  PrismaClient,
} from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { exposureContextKey } from "./exposure-context";
import {
  INTEREST_WATCHED_FRACTION,
  LONG_INTEREST_PLAYBACK_MS,
  MIN_INTEREST_PLAYBACK_MS,
} from "./retention-policy";

// Called inside the evidence transaction, after the learning-owner lock/reset boundary.
export async function rememberThemeEvidence(
  tx: Prisma.TransactionClient,
  row: distribution_video_exposure,
) {
  if (
    !row.duration_ms ||
    row.unique_watched_ms === null ||
    row.retention_effective_ms === null ||
    !(
      row.retention_effective_ms >= LONG_INTEREST_PLAYBACK_MS ||
      (row.retention_effective_ms >= MIN_INTEREST_PLAYBACK_MS &&
        row.unique_watched_ms / row.duration_ms >= INTEREST_WATCHED_FRACTION)
    )
  )
    return;
  const surface = row.context_key.split(":", 1)[0];
  if (!["home", "community", "reels-home", "reels-community", "post"].includes(surface)) return;
  const communities = await tx.community.findMany({
    where: { active: true, deleted: false },
    select: { id: true, slug: true },
  });
  const community = communities.find(
    (item) => exposureContextKey(surface, item.slug) === row.context_key,
  );
  if (!community) return;
  const where = {
    activation_id_visitor_key_community_id: {
      activation_id: row.activation_id,
      visitor_key: row.visitor_key,
      community_id: community.id,
    },
  };
  const existing = await tx.distribution_theme_memory.findUnique({ where });
  if (existing && existing.actor_user_id !== row.actor_user_id)
    throw new Error("Conflicting theme memory ownership");
  if (existing && existing.last_interest_at >= row.issued_at) return;
  await tx.distribution_theme_memory.upsert({
    where,
    create: {
      ...where.activation_id_visitor_key_community_id,
      actor_user_id: row.actor_user_id,
      last_interest_at: row.issued_at,
    },
    update: { last_interest_at: row.issued_at },
  });
}

export class DistributionThemeMemory {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
  ) {}

  async read(viewer: DistributionViewer): Promise<string[]> {
    if (!viewer.measurementAllowed || (!viewer.userId && !viewer.visitorKey)) return [];
    return this.db.$transaction(
      async (tx) => {
        let owner: Prisma.distribution_theme_memoryWhereInput;
        if (viewer.userId) {
          const actor = await tx.user.findFirst({
            where: { id: viewer.userId, active: true, deleted: false },
            select: { id: true },
          });
          if (!actor || !(await this.mayMeasure(actor.id))) return [];
          const aliases = await tx.distribution_visitor_claim.findMany({
            where: { user_id: actor.id },
            select: { visitor_key: true },
          });
          owner = {
            OR: [
              { visitor_key: `u:${actor.id}`, actor_user_id: actor.id },
              {
                visitor_key: { in: aliases.map((alias) => alias.visitor_key) },
                OR: [{ actor_user_id: null }, { actor_user_id: actor.id }],
              },
            ],
          };
        } else {
          const key = `v:${viewer.visitorKey}`;
          if (await tx.distribution_visitor_claim.findUnique({ where: { visitor_key: key } }))
            return [];
          owner = { visitor_key: key, actor_user_id: null };
        }
        const rows = await tx.distribution_theme_memory.findMany({
          where: {
            ...owner,
            activation_id: this.activationId,
            community: { active: true, deleted: false },
          },
          select: {
            visitor_key: true,
            last_interest_at: true,
            community: { select: { slug: true } },
          },
          orderBy: [{ last_interest_at: "desc" }, { community_id: "asc" }],
        });
        // Older backends can reset the shared boundary without knowing this table.
        const boundaries = await tx.distribution_learning_boundary.findMany({
          where: {
            visitor_key: {
              in: [
                ...rows.map((row) => row.visitor_key),
                ...(viewer.userId ? [`u:${viewer.userId}`] : []),
              ],
            },
          },
          select: { visitor_key: true, reset_at: true },
        });
        const resetAt = new Map(boundaries.map((row) => [row.visitor_key, row.reset_at.getTime()]));
        const accountReset = viewer.userId ? (resetAt.get(`u:${viewer.userId}`) ?? 0) : 0;
        return [
          ...new Set(
            rows
              .filter(
                (row) =>
                  row.last_interest_at.getTime() >
                  Math.max(accountReset, resetAt.get(row.visitor_key) ?? 0),
              )
              .map((row) => row.community.slug),
          ),
        ];
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
