import { z } from "zod";
import prisma from "@/infra/database/prisma";
import { isTransactionalEmailConfigured, send } from "@/modules/api/config/nodemailer/send";
import { VISIBILITY_NOTICE_KEY, visibilityEmail } from "./notices";
import { lockVisibilityProfile } from "./preferences";

const metadata = z.object({
  pauseId: z.string(),
  revision: z.number().int(),
  userId: z.string(),
  kind: z.enum(["auto", "blocked", "30", "reminder"]),
});
export async function processVisibilityEmails(
  delivery = { configured: isTransactionalEmailConfigured, send },
) {
  if (!delivery.configured()) return;
  const scope = { trigger_key: VISIBILITY_NOTICE_KEY, channel: "email", deleted: false };
  const stale = await prisma.notification_delivery.findMany({
    where: { ...scope, status: "sending", updatedAt: { lt: new Date(Date.now() - 300_000) } },
    take: 25,
  });
  for (const row of stale)
    await prisma.$transaction(async (tx) => {
      const changed = await tx.notification_delivery.updateMany({
        where: { id: row.id, status: "sending", updatedAt: row.updatedAt },
        data: { status: "failed", failure_reason: "email_delivery_unknown_review_required" },
      });
      const parsed = metadata.safeParse(row.metadata);
      if (changed.count && parsed.success)
        await tx.profile_visibility_event.create({
          data: {
            pause_id: parsed.data.pauseId,
            kind: "email_unconfirmed",
            detail: { deliveryId: row.id },
          },
        });
    });
  const rows = await prisma.notification_delivery.findMany({
    where: { ...scope, status: "queued" },
    orderBy: { createdAt: "asc" },
    take: 25,
  });
  for (const row of rows) {
    const parsed = metadata.safeParse(row.metadata);
    if (!parsed.success) {
      await prisma.notification_delivery.updateMany({
        where: { id: row.id, status: "queued" },
        data: { status: "skipped", failure_reason: "invalid_visibility_metadata" },
      });
      continue;
    }
    const event = parsed.data;
    const user = await prisma.user.findFirst({
      where: {
        id: row.user_id,
        active: true,
        deleted: false,
        confirmed: true,
        account_status: "active",
      },
      select: { email: true, name: true },
    });
    if (!user?.email) {
      await prisma.notification_delivery.updateMany({
        where: { id: row.id, status: "queued" },
        data: { status: "skipped", failure_reason: "recipient_unavailable" },
      });
      continue;
    }
    const message = visibilityEmail(user.email, user.name ?? "", event.kind);
    if (!message) continue;
    const claimed = await prisma.$transaction(async (tx) => {
      const profile = await lockVisibilityProfile(tx, row.user_id);
      const pause = await tx.profile_visibility_pause.findUnique({ where: { id: event.pauseId } });
      const newerPause =
        profile &&
        pause &&
        (await tx.profile_visibility_pause.findFirst({
          where: { profile_id: profile.id, hidden_at: { gt: pause.hidden_at } },
          select: { id: true },
        }));
      const expectedRevision = event.revision + (event.kind === "auto" ? 1 : 0);
      if (
        !profile ||
        !pause ||
        newerPause ||
        pause.revision !== expectedRevision ||
        (event.kind === "auto"
          ? !profile.published || pause.state !== "auto_completed"
          : profile.published || !["reminded", "blocked"].includes(pause.state))
      ) {
        await tx.notification_delivery.updateMany({
          where: { id: row.id, status: "queued" },
          data: { status: "skipped", failure_reason: "visibility_changed" },
        });
        return false;
      }
      return (
        (
          await tx.notification_delivery.updateMany({
            where: { id: row.id, status: "queued" },
            data: { status: "sending" },
          })
        ).count > 0
      );
    });
    if (!claimed) continue;
    // SMTP has no idempotency key. A claimed send may finish after a manual change;
    // an ambiguous send is held for review, never blindly retried.
    let sent = false;
    try {
      sent = await delivery.send(message);
    } catch {
      /* Recorded below without provider details. */
    }
    await prisma.$transaction(async (tx) => {
      await tx.notification_delivery.updateMany({
        where: { id: row.id, status: "sending" },
        data: {
          status: sent ? "sent" : "failed",
          sent_at: sent ? new Date() : null,
          failure_reason: sent ? null : "email_delivery_unknown_review_required",
        },
      });
      await tx.profile_visibility_event.create({
        data: {
          pause_id: event.pauseId,
          kind: sent ? "email_sent" : "email_unconfirmed",
          detail: { deliveryId: row.id },
        },
      });
    });
  }
}
