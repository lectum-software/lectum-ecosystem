import { createHash } from "node:crypto";
import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { isTransactionalEmailConfigured, send } from "@/modules/api/config/nodemailer/send";
import { buildProfessionalFullDisplayName } from "@/utils/professional-name";
import { toSafeErrorLog } from "@/utils/safe-error-log";
import {
  activeProfessionalEntitlementWhere,
  isVerifiedProfessionalEntitlement,
} from "@/utils/subscription-entitlement";
import { isEditorialPostEmailSuppressed } from "./editorial-email-policy";
import {
  eligibleVideoProfessionalWhere,
  type PendingTestimonialInvitation,
  TESTIMONIAL_WINDOW_MS,
} from "./pending-testimonial-invitation";
import { isReplyEmailAllowed } from "./reply-email";
import { reviewEmailMessage } from "./review-email-message";

export const REVIEW_EMAIL_KEY = "video_review_request";
export const isReviewEmailEnabled = () => process.env.REVIEW_EMAIL_ENABLED === "true";
export const reviewEmailId = (patientId: string, postId: string) =>
  `review_email_${createHash("sha256")
    .update(JSON.stringify([patientId, postId]))
    .digest("hex")}`;

// One durable claim per post, independent of the recurring in-app invitation batches.
export async function enqueueReviewEmail(
  tx: Prisma.TransactionClient,
  params: PendingTestimonialInvitation,
) {
  if (!isReviewEmailEnabled()) return;
  const reply = await tx.post_reply.findFirst({
    where: {
      id: params.replyId,
      author_id: params.actorId,
      deleted: false,
      parent_reply_id: null,
      media_type: "video",
      media_url: { not: null },
      NOT: { media_url: "" },
      post: {
        editorial_schedule: { is: null },
        author_id: params.patientId,
        deleted: false,
        status: "publicado",
        community: { deleted: false },
      },
      author: eligibleVideoProfessionalWhere(params.patientId, params.replyId),
    },
    select: { post_id: true, createdAt: true },
  });
  if (!reply) return;
  const patient = await tx.user.findFirst({
    where: {
      id: params.patientId,
      role: "paciente",
      active: true,
      deleted: false,
      account_status: "active",
    },
    select: { id: true },
  });
  if (!patient) return;
  // Do not start a new window for a later reply to a post that already had video replies.
  const first = await tx.post_reply.findFirst({
    where: {
      post_id: reply.post_id,
      parent_reply_id: null,
      media_type: "video",
      media_url: { not: null },
      NOT: { media_url: "" },
      author: { role: "psicologo" },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  if (first?.id !== params.replyId) return;
  const id = reviewEmailId(params.patientId, reply.post_id);
  await tx.notification_delivery.upsert({
    where: { id },
    update: {},
    create: {
      id,
      user_id: params.patientId,
      source: "automatic",
      trigger_key: REVIEW_EMAIL_KEY,
      channel: "email",
      status: "queued",
      createdAt: reply.createdAt,
      metadata: { post_id: reply.post_id },
    },
  });
}

type Dependencies = {
  db: Pick<typeof prisma, "notification_delivery" | "user" | "post_reply" | "editorial_schedule">;
  send: typeof send;
  configured: typeof isTransactionalEmailConfigured;
};

export async function deliverReviewEmails(
  now = new Date(),
  dependencies: Dependencies = { db: prisma, send, configured: isTransactionalEmailConfigured },
) {
  if (!isReviewEmailEnabled() || !dependencies.configured()) return;
  const { db } = dependencies;
  const pending = await db.notification_delivery.findMany({
    where: {
      trigger_key: REVIEW_EMAIL_KEY,
      channel: "email",
      status: "queued",
      deleted: false,
      createdAt: { lte: new Date(now.getTime() - TESTIMONIAL_WINDOW_MS) },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 100,
  });
  for (const delivery of pending) {
    try {
      const metadata = delivery.metadata as { post_id?: unknown } | null;
      const postId = typeof metadata?.post_id === "string" ? metadata.post_id : null;
      if (postId && (await isEditorialPostEmailSuppressed(db, postId))) {
        await db.notification_delivery.updateMany({
          where: { id: delivery.id, status: "queued", deleted: false },
          data: { status: "skipped", failure_reason: "editorial_post_email_suppressed" },
        });
        continue;
      }
      const patient = await db.user.findFirst({
        where: {
          id: delivery.user_id,
          role: "paciente",
          active: true,
          deleted: false,
          account_status: "active",
        },
        select: {
          email: true,
          confirmed: true,
          name: true,
          notification_preference: { select: { prefs: true } },
        },
      });
      let reason = !patient
        ? "recipient_unavailable"
        : !patient.confirmed
          ? "email_unconfirmed"
          : !patient.email?.trim()
            ? "email_missing"
            : !isReplyEmailAllowed(patient.notification_preference?.prefs)
              ? "preference_disabled"
              : !postId
                ? "invalid_metadata"
                : null;
      const replies =
        !reason && postId
          ? await db.post_reply.findMany({
              where: {
                post_id: postId,
                parent_reply_id: null,
                deleted: false,
                media_type: "video",
                media_url: { not: null },
                NOT: { media_url: "" },
                createdAt: {
                  gte: delivery.createdAt,
                  lt: new Date(delivery.createdAt.getTime() + TESTIMONIAL_WINDOW_MS),
                },
                post: {
                  author_id: delivery.user_id,
                  deleted: false,
                  status: "publicado",
                  community: { deleted: false },
                  notification_mutes: { none: { user_id: delivery.user_id, deleted: false } },
                },
                author: eligibleVideoProfessionalWhere(delivery.user_id),
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
              select: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    psychologist_profile: {
                      select: {
                        professional_first_name: true,
                        professional_last_name: true,
                        gender: true,
                        cfp_verified_at: true,
                        crp_status: true,
                        subscriptions: {
                          where: activeProfessionalEntitlementWhere(),
                          select: { id: true, source: true },
                          take: 1,
                        },
                      },
                    },
                  },
                },
              },
            })
          : [];
      const unique = [...new Map(replies.map(({ author }) => [author.id, author])).values()];
      const message =
        patient && unique.length
          ? reviewEmailMessage(
              patient.email!,
              patient.name ?? "",
              unique.map((professional) => ({
                id: professional.id,
                name: buildProfessionalFullDisplayName({
                  fallbackName: professional.name || "Psicólogo",
                  firstName: professional.psychologist_profile?.professional_first_name,
                  lastName: professional.psychologist_profile?.professional_last_name,
                }),
                gender: professional.psychologist_profile?.gender ?? null,
                verified: isVerifiedProfessionalEntitlement(professional.psychologist_profile),
              })),
            )
          : null;
      reason ??= !unique.length
        ? "no_pending_video_reviews"
        : !message
          ? "public_url_missing"
          : null;
      // Claim before SMTP: ambiguous outcomes are never retried automatically.
      const claimed = await db.notification_delivery.updateMany({
        where: { id: delivery.id, status: "queued", deleted: false },
        data: { status: reason ? "skipped" : "sending", failure_reason: reason },
      });
      if (!claimed.count || reason || !message) continue;
      let sent = false;
      try {
        sent = await dependencies.send(message);
      } catch {
        /* Persist the sanitized outcome below. */
      }
      await db.notification_delivery.update({
        where: { id: delivery.id },
        data: {
          status: sent ? "sent" : "failed",
          sent_at: sent ? now : null,
          failure_reason: sent ? null : "email_send_failed",
        },
      });
    } catch (error) {
      console.error("[REVIEW EMAIL]", toSafeErrorLog(error, "ReviewEmailError"));
    }
  }
}
