import prisma from "@/infra/database/prisma";
import { mayReactivate } from "./eligibility";
import { enqueueVisibilityNotice } from "./notices";
import { lockVisibilityProfile } from "./preferences";

export async function processVisibilityReturns() {
  const rows = await prisma.profile_visibility_pause.findMany({
    where: { state: "pending", resumed_at: null, due_at: { lte: new Date() } },
    include: { profile: { select: { user_id: true } } },
    orderBy: { due_at: "asc" },
    take: 25,
  });
  for (const row of rows)
    await prisma.$transaction(
      async (tx) => {
        const profile = await lockVisibilityProfile(tx, row.profile.user_id);
        if (!profile || profile.published) {
          const cancelled = await tx.profile_visibility_pause.updateMany({
            where: { id: row.id, state: "pending", resumed_at: null },
            data: { state: "cancelled", due_at: null, revision: { increment: 1 } },
          });
          if (cancelled.count)
            await tx.profile_visibility_event.create({
              data: { pause_id: row.id, kind: "schedule_cancelled" },
            });
          return;
        }
        const pause = await tx.profile_visibility_pause.findUnique({ where: { id: row.id } });
        if (
          !pause ||
          pause.resumed_at ||
          pause.state !== "pending" ||
          !pause.due_at ||
          pause.due_at > new Date()
        )
          return;
        const auto = pause.return_mode === "auto";
        const allowed = auto && (await mayReactivate(tx, profile.id));
        const kind = allowed ? "auto" : auto ? "blocked" : pause.default_delay ? "30" : "reminder";
        await tx.profile_visibility_pause.update({
          where: { id: pause.id },
          data: {
            state: allowed ? "auto_completed" : auto ? "blocked" : "reminded",
            due_at: null,
          },
        });
        if (allowed)
          await tx.psychologist_profile.update({
            where: { id: profile.id },
            data: { published: true },
          });
        else
          await tx.profile_visibility_event.create({
            data: { pause_id: pause.id, kind: auto ? "automatic_return_blocked" : "reminder_due" },
          });
        await enqueueVisibilityNotice(tx, {
          pauseId: pause.id,
          revision: pause.revision,
          userId: profile.user_id,
          kind,
        });
      },
      { timeout: 15_000 },
    );
}
