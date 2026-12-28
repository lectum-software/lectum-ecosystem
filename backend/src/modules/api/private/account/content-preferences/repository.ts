import { createHash } from "node:crypto";
import type { PrismaClient } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { withSerializableTransaction } from "@/utils/prisma-transaction";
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

export const replaceThemePreferences = async (userId: string, input: ThemePreferenceInput) =>
  withSerializableTransaction(async (tx) => {
    if (!parseThemePreferenceInput(input)) return null;
    if (
      !(await tx.user.findFirst({
        where: { id: userId, active: true, deleted: false },
        select: { id: true },
      }))
    )
      return null;
    const count = await tx.community.count({
      where: { id: { in: input.communityIds }, active: true, deleted: false },
    });
    if (count !== input.communityIds.length) return null;
    const id = recordId(userId);
    const previous = await tx.user_background.findUnique({ where: { id } });
    if (previous && (previous.user_id !== userId || previous.type !== CONTENT_PREFERENCE_TYPE))
      return null;
    if (previous && !previous.deleted && !parseThemePreferenceInput(previous.data)) return null;
    // Empty explicit selection is completed onboarding, not a new visitor.
    await tx.user_background.upsert({
      where: { id },
      create: { id, user_id: userId, type: CONTENT_PREFERENCE_TYPE, data: input },
      update: { data: input, deleted: false, deletedAt: null },
    });
    return input;
  });

export const addThemeInterest = async (userId: string, communityId: string) =>
  withSerializableTransaction(async (tx) => {
    const community = await tx.community.findFirst({
      where: { id: communityId, active: true, deleted: false },
      select: { id: true },
    });
    if (!community) return null;
    const id = recordId(userId);
    const previous = await tx.user_background.findUnique({ where: { id } });
    const parsed = parseThemePreferenceInput(previous?.data);
    // Never silently replace an unreadable or foreign preference record.
    if (previous && (previous.user_id !== userId || previous.type !== CONTENT_PREFERENCE_TYPE))
      return null;
    if (previous && !previous.deleted && !parsed) return null;
    const existing = !previous?.deleted && parsed?.action === "select" ? parsed.communityIds : [];
    const input = parseThemePreferenceInput({
      action: "select",
      communityIds: [...new Set([...existing, communityId])],
    });
    if (!input) return null;
    // Retrying the entire read/merge/write prevents concurrent tabs losing a choice.
    await tx.user_background.upsert({
      where: { id },
      create: { id, user_id: userId, type: CONTENT_PREFERENCE_TYPE, data: input },
      update: { data: input, deleted: false, deletedAt: null },
    });
    return input;
  });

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
