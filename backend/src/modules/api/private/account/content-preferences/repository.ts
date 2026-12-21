import { createHash } from "node:crypto";
import type { PrismaClient } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { parseThemePreferenceInput, type ThemePreferenceInput } from "./policy";

export const CONTENT_PREFERENCE_TYPE = "content_theme_preferences_v1";
const recordId = (userId: string) =>
  createHash("sha256").update(`${CONTENT_PREFERENCE_TYPE}:${userId}`).digest("hex");

export const readThemePreferences = async (userId: string, db: PrismaClient = prisma) => {
  const row = await db.user_background.findFirst({
    where: { id: recordId(userId), user_id: userId, type: CONTENT_PREFERENCE_TYPE, deleted: false },
    select: { data: true },
  });
  const parsed = parseThemePreferenceInput(row?.data);
  return parsed ?? { action: "unselected" as const, communityIds: [] };
};

export const saveThemePreferences = async (userId: string, input: ThemePreferenceInput) => {
  return prisma.$transaction(async (tx) => {
    if (input.action === "select") {
      const count = await tx.community.count({
        where: { id: { in: input.communityIds }, active: true, deleted: false },
      });
      if (count !== input.communityIds.length) return null;
    }
    // Dismissal never erases an existing explicit selection, including concurrent tabs.
    if (input.action === "skip") {
      await tx.user_background.upsert({
        where: { id: recordId(userId) },
        create: {
          id: recordId(userId),
          user_id: userId,
          type: CONTENT_PREFERENCE_TYPE,
          data: input,
        },
        update: {},
      });
    } else {
      await tx.user_background.upsert({
        where: { id: recordId(userId) },
        create: {
          id: recordId(userId),
          user_id: userId,
          type: CONTENT_PREFERENCE_TYPE,
          data: input,
        },
        update: { data: input, deleted: false, deletedAt: null },
      });
    }
    const saved = await tx.user_background.findUnique({
      where: { id: recordId(userId) },
      select: { data: true },
    });
    return parseThemePreferenceInput(saved?.data);
  });
};
