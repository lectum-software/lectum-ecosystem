import prisma from "@/infra/database/prisma";
import { isChannelAllowed } from "@/main/notification/preferences";
import { sendWebPushToSubscriptions } from "@/main/notification/push";
import { notification as emitNotification } from "@/main/socket/events/notification";
import { send as sendEmail } from "@/modules/api/config/nodemailer/send";
import { resolvePublicWebUrl } from "@/utils/public-origin";
import { toSafeErrorLog } from "@/utils/safe-error-log";
import { getCourtesyNoticeContext } from "./courtesy-notice-context";
import {
  COURTESY_NOTICE_KEY,
  courtesyDeliveryId,
  courtesyNoticeStage,
  courtesyNoticesEnabled,
} from "./courtesy-notice-policy";

type Channel = "in_app" | "push" | "email";

export async function deliverCourtesyNotice(userId: string, now = new Date()) {
  if (!courtesyNoticesEnabled()) return;
  const initial = await getCourtesyNoticeContext(userId, now);
  if (!initial) return;
  const end = initial.subscription.current_period_end!;
  const stage = courtesyNoticeStage(end, now);
  if (!stage) return;
  for (const channel of ["in_app", "email", "push"] as Channel[]) {
    if (!courtesyNoticesEnabled()) return;
    const fresh = await getCourtesyNoticeContext(userId, new Date());
    if (
      !fresh ||
      fresh.subscription.id !== initial.subscription.id ||
      fresh.subscription.current_period_end?.getTime() !== end.getTime() ||
      courtesyNoticeStage(end) !== stage
    )
      return;
    const { notice, user } = fresh;
    const id = courtesyDeliveryId(initial.subscription.id, end, stage, channel);
    const metadata = {
      stage,
      expires_at: end.toISOString(),
      subscription_id: initial.subscription.id,
      notification_title: notice.title,
      scheduled: notice.scheduled,
    };
    const allowed = isChannelAllowed(
      user.notification_preference?.prefs,
      COURTESY_NOTICE_KEY,
      channel,
    );
    // Unique primary keys arbitrate competing workers. External channels are at-most-once;
    // queued after a crash requires manual review, never an automatic ambiguous retry.
    const claimed = await prisma.$transaction(async (tx) => {
      const claim = await tx.notification_delivery.createMany({
        skipDuplicates: true,
        data: [
          {
            id,
            user_id: userId,
            channel,
            trigger_key: COURTESY_NOTICE_KEY,
            source: "automatic",
            status: allowed ? "queued" : "skipped",
            metadata,
            failure_reason: allowed ? null : "preference_disabled",
          },
        ],
      });
      if (claim.count && allowed && channel === "in_app") {
        await tx.notification.create({
          data: {
            id,
            user_id: userId,
            message_key: COURTESY_NOTICE_KEY,
            message_props: { ...notice, stage },
            redirect: notice.href,
          },
        });
        await tx.notification_delivery.update({
          where: { id },
          data: {
            notification_id: id,
            status: "delivered",
            sent_at: new Date(),
            delivered_at: new Date(),
          },
        });
      }
      return claim;
    });
    if (!claimed.count || !allowed) continue;
    try {
      if (channel === "in_app") {
        await emitNotification([userId]);
      } else if (channel === "push") {
        const result = await sendWebPushToSubscriptions({
          title: notice.title,
          body: notice.body,
          redirect: notice.href,
          subscriptions: user.notification_subscriptions,
        });
        await prisma.notification_delivery.update({
          where: { id },
          data: {
            status: result.status,
            failure_reason: result.failureReason ?? null,
            sent_at: result.status === "sent" ? new Date() : null,
          },
        });
      } else {
        const url = resolvePublicWebUrl(notice.href);
        if (!user.email?.trim() || !url) {
          await prisma.notification_delivery.update({
            where: { id },
            data: {
              status: "skipped",
              failure_reason: !url ? "public_origin_missing" : "email_missing",
            },
          });
          continue;
        }
        const sent = await sendEmail({
          to: user.email,
          subject: notice.title,
          template: "transactional",
          type: "transactional",
          transportTimeoutMs: 30_000,
          messageProps: {
            email: user.email,
            hello: "Olá!",
            name: "",
            html: notice.body,
            btn_accept_invite: notice.action,
            send_for: "Enviado para",
            url,
          },
        });
        await prisma.notification_delivery.update({
          where: { id },
          data: {
            status: sent ? "sent" : "failed",
            failure_reason: sent ? null : "email_send_failed",
            sent_at: sent ? new Date() : null,
          },
        });
      }
    } catch (error) {
      // Socket failures do not invalidate an already persisted in-app notification.
      await prisma.notification_delivery.updateMany({
        where: { id, status: "queued" },
        data: { status: "failed", failure_reason: "delivery_failed" },
      });
      console.error("[COURTESY NOTICE]", toSafeErrorLog(error, "CourtesyNoticeDeliveryError"));
    }
  }
}

export async function runCourtesyNotices(now = new Date()) {
  if (!courtesyNoticesEnabled()) return;
  let cursor: string | undefined;
  do {
    const rows = await prisma.professional_subscription.findMany({
      where: {
        deleted: false,
        source: "admin_grant",
        status: "ativa",
        current_period_end: { gt: now, lte: new Date(now.getTime() + 7 * 86_400_000) },
        plan: { deleted: false, slug: "profissional" },
        psychologist: { deleted: false, user: { deleted: false, active: true, role: "psicologo" } },
      },
      select: { id: true, current_period_end: true, psychologist: { select: { user_id: true } } },
      orderBy: { id: "asc" },
      take: 100,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    for (const row of rows) {
      if (!courtesyNoticesEnabled()) return;
      if (!courtesyNoticeStage(row.current_period_end, now)) continue;
      try {
        await deliverCourtesyNotice(row.psychologist.user_id, now);
      } catch (error) {
        console.error("[COURTESY NOTICE]", toSafeErrorLog(error, "CourtesyNoticeRunError"));
      }
    }
    cursor = rows.length === 100 ? rows[rows.length - 1].id : undefined;
  } while (cursor);
}
