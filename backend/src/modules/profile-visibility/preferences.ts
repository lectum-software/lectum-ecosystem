import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { returnSchedule, visibilityPreferenceSchema } from "./policy";

export async function lockVisibilityProfile(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM psychologist_profiles WHERE user_id = ${userId} FOR UPDATE`;
  return tx.psychologist_profile.findFirst({
    where: {
      user_id: userId,
      deleted: false,
      user: { active: true, deleted: false, role: "psicologo" },
    },
  });
}

export async function currentVisibilityPause(userId: string) {
  const pause = await prisma.profile_visibility_pause.findFirst({
    where: { resumed_at: null, profile: { user_id: userId, deleted: false, published: false } },
  });
  return pause
    ? {
        id: pause.id,
        revision: pause.revision,
        reason: pause.reason,
        note: pause.note,
        returnDate: pause.return_date,
        mode: pause.return_mode,
        dueAt: pause.due_at,
        defaultDelay: pause.default_delay,
        state: pause.state,
      }
    : null;
}

export async function changeVisibilityPreferences(userId: string, body: unknown, cancel = false) {
  const parsed = visibilityPreferenceSchema.safeParse(body);
  if (!parsed.success) return 400;
  return prisma.$transaction(async (tx) => {
    const profile = await lockVisibilityProfile(tx, userId);
    if (!profile) return 404;
    if (profile.published) return 409;
    let pause = await tx.profile_visibility_pause.findFirst({
      where: { profile_id: profile.id, resumed_at: null },
    });
    if (
      (pause?.id ?? null) !== parsed.data.pauseId ||
      (pause?.revision ?? 0) !== parsed.data.revision
    )
      return 409;
    if (cancel && !pause) return 409;
    let schedule: ReturnType<typeof returnSchedule>;
    try {
      schedule = returnSchedule(parsed.data, pause?.hidden_at ?? new Date(), new Date());
    } catch {
      return 400;
    }
    if (!pause) {
      pause = await tx.profile_visibility_pause.create({ data: { profile_id: profile.id } });
      await tx.profile_visibility_event.create({
        data: { pause_id: pause.id, kind: "existing_hidden_observed" },
      });
    }
    const changes = cancel
      ? {
          state: "cancelled",
          due_at: null,
          return_date: null,
          return_mode: null,
          default_delay: false,
        }
      : {
          ...schedule,
          reason: parsed.data.reason,
          note: parsed.data.reason === "other" ? parsed.data.note : null,
          return_date: parsed.data.returnDate,
        };
    await tx.profile_visibility_pause.update({
      where: { id: pause.id },
      data: { ...changes, revision: { increment: 1 } },
    });
    await tx.profile_visibility_event.create({
      data: {
        pause_id: pause.id,
        kind: cancel ? "schedule_cancelled" : "preferences_saved",
        detail: JSON.parse(JSON.stringify(changes)),
      },
    });
    return 200;
  });
}
