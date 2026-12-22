import type { Prisma, PrismaClient } from "@/external/generated/prisma/client";
import { isSerializableRetryableError } from "@/utils/prisma-error";
import { lockLearningOwners } from "./video-memory-repository";

// Account identity comes from authentication; guest ownership requires an existing session.
export type LearningResetOwner = { userId: string } | { visitorId: string; sessionId: string };

export class DistributionLearningReset {
  constructor(private readonly db: PrismaClient) {}

  async reset(owner: LearningResetOwner) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.resetOnce(owner);
      } catch (error) {
        if (attempt >= 2 || !isSerializableRetryableError(error)) throw error;
        await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 25));
      }
    }
  }

  private async resetOnce(owner: LearningResetOwner) {
    const valid = (id: string) =>
      typeof id === "string" && id.trim().length > 0 && id.length <= 128;
    if (
      "userId" in owner ? !valid(owner.userId) : !valid(owner.visitorId) || !valid(owner.sessionId)
    )
      return false;
    return this.db.$transaction(
      async (tx) => {
        let where: Prisma.distribution_feed_stateWhereInput;
        let ownerKeys: string[];
        await lockLearningOwners(tx, [
          "userId" in owner ? `u:${owner.userId}` : `v:${owner.visitorId}`,
        ]);
        if ("userId" in owner) {
          if (
            !(await tx.user.findFirst({
              where: { id: owner.userId, active: true, deleted: false },
              select: { id: true },
            }))
          )
            return false;
          const aliases = await tx.distribution_visitor_claim.findMany({
            where: { user_id: owner.userId },
            select: { visitor_key: true },
          });
          ownerKeys = [`u:${owner.userId}`, ...aliases.map((alias) => alias.visitor_key)];
          where = {
            OR: [
              { visitor_key: `u:${owner.userId}`, actor_user_id: owner.userId },
              {
                visitor_key: { in: aliases.map((alias) => alias.visitor_key) },
                actor_user_id: null,
              },
            ],
          };
        } else {
          const key = `v:${owner.visitorId}`;
          if (await tx.distribution_visitor_claim.findUnique({ where: { visitor_key: key } }))
            return false;
          if (
            !(await tx.visitor_session.findFirst({
              where: {
                visitor_id: owner.visitorId,
                session_id: owner.sessionId,
                user_id: null,
                deleted: false,
              },
              select: { id: true },
            }))
          )
            return false;
          where = { visitor_key: key, actor_user_id: null };
          ownerKeys = [key];
        }
        await lockLearningOwners(tx, ownerKeys);
        const resetAt = new Date();
        for (const key of ownerKeys)
          await tx.distribution_learning_boundary.upsert({
            where: { visitor_key: key },
            create: {
              visitor_key: key,
              actor_user_id: "userId" in owner ? owner.userId : null,
              reset_at: resetAt,
            },
            update: { reset_at: resetAt, actor_user_id: "userId" in owner ? owner.userId : null },
          });
        await tx.distribution_video_memory.deleteMany({
          where: {
            visitor_key: { in: ownerKeys },
            OR: [
              { actor_user_id: null },
              ...("userId" in owner ? [{ actor_user_id: owner.userId }] : []),
            ],
          },
        });
        // Keep opaque IDs as expired tombstones: an old start/advance cannot revive them.
        await tx.distribution_theme_memory.deleteMany({
          where: {
            visitor_key: { in: ownerKeys },
            OR: [
              { actor_user_id: null },
              ...("userId" in owner ? [{ actor_user_id: owner.userId }] : []),
            ],
          },
        });
        // New sessions have no prior interest; playback and contact ledgers are untouched.
        const expired = new Date(0);
        await tx.distribution_feed_state.updateMany({
          where,
          data: { members: [], batch_number: 0, expires_at: expired },
        });
        await tx.distribution_feed_delivery.deleteMany({
          where: { state: { ...where, expires_at: expired } },
        });
        return true;
      },
      { isolationLevel: "ReadCommitted" },
    );
  }
}
