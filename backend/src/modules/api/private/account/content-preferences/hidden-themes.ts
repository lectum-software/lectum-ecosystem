import { createHash } from "node:crypto";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";

export const HIDDEN_THEME_TYPE = "content_hidden_theme_v1";
const communityIdSchema = z.string().min(1).max(128);
export const hiddenThemeInput = z
  .object({ communityId: communityIdSchema, hidden: z.boolean() })
  .strict();
const recordSchema = z.object({ communityId: communityIdSchema }).strict();
const recordId = (userId: string, communityId: string) =>
  createHash("sha256")
    .update(JSON.stringify([HIDDEN_THEME_TYPE, userId, communityId]))
    .digest("hex");

export class HiddenThemesRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  async list(userId: string): Promise<Set<string>> {
    const rows = await this.db.user_background.findMany({
      where: { user_id: userId, type: HIDDEN_THEME_TYPE, deleted: false },
      select: { id: true, data: true },
    });
    const ids = new Set<string>();
    for (const row of rows) {
      const data = recordSchema.parse(row.data);
      if (row.id !== recordId(userId, data.communityId))
        throw new Error("Invalid content preference");
      ids.add(data.communityId);
    }
    return ids;
  }

  async set(userId: string, value: unknown): Promise<boolean> {
    const parsed = hiddenThemeInput.safeParse(value);
    if (!parsed.success) return false;
    const input = parsed.data;
    return this.db.$transaction(async (tx) => {
      if (
        !(await tx.user.findFirst({
          where: { id: userId, active: true, deleted: false },
          select: { id: true },
        }))
      )
        return false;
      // A removed community must still be restorable in the person's preferences.
      if (
        input.hidden &&
        !(await tx.community.findFirst({
          where: { id: input.communityId, active: true, deleted: false },
          select: { id: true },
        }))
      )
        return false;
      const id = recordId(userId, input.communityId);
      if (input.hidden) {
        await tx.user_background.upsert({
          where: { id },
          create: {
            id,
            user_id: userId,
            type: HIDDEN_THEME_TYPE,
            data: { communityId: input.communityId },
          },
          update: { deleted: false, deletedAt: null },
        });
      } else {
        await tx.user_background.updateMany({
          where: { id, user_id: userId, type: HIDDEN_THEME_TYPE, deleted: false },
          data: { deleted: true, deletedAt: new Date() },
        });
      }
      return true;
    });
  }
}
