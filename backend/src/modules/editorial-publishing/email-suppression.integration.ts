import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { isEditorialPostEmailSuppressed } from "@/main/notification/editorial-email-policy";
import { sendReplyEmail } from "@/main/notification/reply-email";
import {
  deliverReviewEmails,
  enqueueReviewEmail,
  REVIEW_EMAIL_KEY,
  reviewEmailId,
} from "@/main/notification/review-email";
import { renderTemplate } from "@/modules/api/config/nodemailer/send";

export async function exerciseEditorialEmailSuppression(
  db: PrismaClient,
  communityId: string,
  patientId: string,
) {
  const prefix = `editorial-email-${randomUUID()}`;
  const start = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const originalFlag = process.env.REVIEW_EMAIL_ENABLED;
  const originalUrl = process.env.WEB_URL;
  process.env.REVIEW_EMAIL_ENABLED = "true";
  process.env.WEB_URL = "http://localhost:3150";
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  let rendered = 0;
  const dependencies = {
    db,
    configured: () => true,
    send: async (
      message: Parameters<typeof import("@/modules/api/config/nodemailer/send").send>[0],
    ) => {
      const result = await transport.sendMail({
        from: "local@example.invalid",
        to: "local@example.invalid",
        subject: message.subject,
        html: renderTemplate(message.template, message.messageProps),
      });
      assert.ok(Buffer.isBuffer(result.message));
      rendered++;
      return true;
    },
  };
  try {
    const professional = await db.user.create({
      data: {
        id: prefix,
        name: "Local integration",
        email: `${prefix}@example.invalid`,
        role: "psicologo",
        confirmed: true,
      },
    });
    const profile = await db.psychologist_profile.create({
      data: {
        user_id: professional.id,
        published: true,
        video_url: "/local.mp4",
        crp_status: "aprovado",
      },
    });
    await db.subscription_plan.create({
      data: { id: prefix, slug: prefix, name: "Local integration" },
    });
    await db.professional_subscription.create({
      data: { psychologist_id: profile.id, plan_id: prefix, status: "ativa" },
    });
    // Same internal author/email: an ordinary post must retain its existing email behavior.
    const ordinary = await db.community_post.create({
      data: {
        id: prefix,
        author_id: patientId,
        community_id: communityId,
        title: "Local control",
        content: "Local control",
      },
    });
    const posts = await db.community_post.findMany({
      where: { community_id: communityId, editorial_schedule: { isNot: null } },
    });
    const cases = [
      posts.find((p) => p.anonymous),
      posts.find((p) => !p.anonymous && p.editorial_avatar === null),
    ];
    assert.ok(cases.every(Boolean), "Real named/no-photo and anonymous editorial posts required");
    for (const post of [...cases, ordinary]) {
      assert.ok(post);
      const blocked = post.id !== ordinary.id;
      assert.equal(await isEditorialPostEmailSuppressed(db, post.id), blocked);
      const reply = await db.post_reply.create({
        data: {
          post_id: post.id,
          author_id: professional.id,
          content: "Local video",
          media_type: "video",
          media_url: "/local.mp4",
          createdAt: start,
        },
      });
      const params = {
        actorId: professional.id,
        recipientId: patientId,
        replyId: reply.id,
        postId: post.id,
        communitySlug: "local",
      };
      const before = rendered;
      await sendReplyEmail(params, dependencies);
      if (blocked) {
        // Includes another participant receiving a nested reply in the same editorial post.
        await sendReplyEmail(
          { ...params, actorId: patientId, recipientId: professional.id, parentReplyId: reply.id },
          dependencies,
        );
        assert.equal(rendered, before);
        assert.equal(
          await db.notification_delivery.count({
            where: {
              trigger_key: "nova_resposta",
              metadata: { path: ["post_id"], equals: post.id },
            },
          }),
          0,
        );
      } else assert.equal(rendered, before + 1);
      await db.$transaction((tx) =>
        enqueueReviewEmail(tx, { actorId: professional.id, patientId, replyId: reply.id }),
      );
      const id = reviewEmailId(patientId, post.id);
      const queued = await db.notification_delivery.findUnique({ where: { id } });
      if (blocked) {
        assert.equal(queued, null, "Editorial review request must not be enqueued");
        // A request queued before deployment must be skipped by the real worker.
        await db.notification_delivery.create({
          data: {
            id,
            user_id: patientId,
            channel: "email",
            source: "automatic",
            trigger_key: REVIEW_EMAIL_KEY,
            status: "queued",
            createdAt: start,
            metadata: { post_id: post.id },
          },
        });
      } else assert.equal(queued?.status, "queued");
      const beforeWorker = rendered;
      await deliverReviewEmails(new Date(), dependencies);
      const delivery = await db.notification_delivery.findUniqueOrThrow({ where: { id } });
      assert.equal(delivery.status, blocked ? "skipped" : "sent");
      assert.equal(delivery.failure_reason, blocked ? "editorial_post_email_suppressed" : null);
      assert.equal(rendered, beforeWorker + (blocked ? 0 : 1));
      await deliverReviewEmails(new Date(), dependencies);
      assert.equal(rendered, beforeWorker + (blocked ? 0 : 1), "Worker retry must not resend");
    }
  } finally {
    transport.close();
    await db.notification_delivery.deleteMany({ where: { user_id: { in: [patientId, prefix] } } });
    await db.post_reply.deleteMany({ where: { author_id: prefix } });
    await db.community_post.deleteMany({ where: { id: prefix } });
    await db.professional_subscription.deleteMany({ where: { plan_id: prefix } });
    await db.psychologist_profile.deleteMany({ where: { user_id: prefix } });
    await db.user.deleteMany({ where: { id: prefix } });
    await db.subscription_plan.deleteMany({ where: { id: prefix } });
    if (originalFlag === undefined) delete process.env.REVIEW_EMAIL_ENABLED;
    else process.env.REVIEW_EMAIL_ENABLED = originalFlag;
    if (originalUrl === undefined) delete process.env.WEB_URL;
    else process.env.WEB_URL = originalUrl;
  }
}
