import { createHash } from "node:crypto";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";

export const HIDDEN_PROFESSIONAL_TYPE = "content_hidden_professional_v1";
const professionalIdSchema = z.string().min(1).max(128);
export const hiddenProfessionalInput = z
  .object({
    professionalId: professionalIdSchema,
    hidden: z.boolean(),
  })
  .strict();
const recordSchema = z.object({ professionalId: professionalIdSchema }).strict();
const recordId = (userId: string, professionalId: string) =>
  createHash("sha256")
    .update(JSON.stringify([HIDDEN_PROFESSIONAL_TYPE, userId, professionalId]))
    .digest("hex");

export class HiddenProfessionalsRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  async list(userId: string): Promise<Set<string>> {
    const rows = await this.db.user_background.findMany({
      where: { user_id: userId, type: HIDDEN_PROFESSIONAL_TYPE, deleted: false },
      select: { id: true, data: true },
    });
    const ids = new Set<string>();
    for (const row of rows) {
      const data = recordSchema.parse(row.data);
      if (row.id !== recordId(userId, data.professionalId))
        throw new Error("Invalid content preference");
      ids.add(data.professionalId);
    }
    return ids;
  }

  async set(userId: string, value: unknown): Promise<boolean> {
    const parsed = hiddenProfessionalInput.safeParse(value);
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
      // Restoring remains possible even when the professional is no longer available.
      if (
        input.hidden &&
        !(await tx.user.findFirst({
          where: {
            id: input.professionalId,
            role: "psicologo",
            active: true,
            deleted: false,
            psychologist_profile: { isNot: null },
          },
          select: { id: true },
        }))
      )
        return false;
      const id = recordId(userId, input.professionalId);
      if (!input.hidden) {
        await tx.user_background.updateMany({
          where: { id, user_id: userId, type: HIDDEN_PROFESSIONAL_TYPE, deleted: false },
          data: { deleted: true, deletedAt: new Date() },
        });
      } else {
        await tx.user_background.upsert({
          where: { id },
          create: {
            id,
            user_id: userId,
            type: HIDDEN_PROFESSIONAL_TYPE,
            data: { professionalId: input.professionalId },
          },
          update: { deleted: false, deletedAt: null },
        });
      }
      return true;
    });
  }
}
