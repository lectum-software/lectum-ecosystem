import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import prisma from "../src/infra/database/prisma";
import { TESTIMONIAL_WINDOW_MS } from "../src/main/notification/pending-testimonial-invitation";
import {
  deliverReviewEmails,
  enqueueReviewEmail,
  reviewEmailId,
} from "../src/main/notification/review-email";
import type { reviewEmailMessage } from "../src/main/notification/review-email-message";
import { withSerializableTransaction } from "../src/utils/prisma-transaction";

const database = new URL(process.env.DATABASE_URL!);
assert.equal(database.hostname, "127.0.0.1");
assert.equal(database.port, "55432");
assert.equal(database.pathname, "/lectum_review_email_dev");
process.env.REVIEW_EMAIL_ENABLED = "true";
process.env.WEB_URL = "http://localhost:3150";
const prefix = `review-mail-qa-${randomUUID()}`;
const patient = `${prefix}-patient`;
const pros = Array.from({ length: 6 }, (_, i) => `${prefix}-pro-${i}`);
const users = [patient, ...pros];
const start = new Date(Date.now() - TESTIMONIAL_WINDOW_MS);
const at = (offset: number) => new Date(start.getTime() + offset);
const sends: NonNullable<ReturnType<typeof reviewEmailMessage>>[] = [];
const dependencies = {
  db: prisma,
  configured: () => true,
  send: async (message: unknown) => {
    sends.push(message as (typeof sends)[number]);
    return true;
  },
};
const queue = (replyId: string, actorId = pros[0]) =>
  withSerializableTransaction(
    (tx) => enqueueReviewEmail(tx, { patientId: patient, actorId, replyId }),
    5,
  );

async function main() {
  try {
    await prisma.user.createMany({
      data: users.map((id) => ({
        id,
        name: id,
        email: `${id}@example.invalid`,
        confirmed: true,
        role: id === patient ? "paciente" : "psicologo",
      })),
    });
    await prisma.subscription_plan.create({
      data: { id: prefix, slug: prefix, name: "Integration only" },
    });
    for (const id of pros) {
      const profile = await prisma.psychologist_profile.create({
        data: { user_id: id, published: true, video_url: "/qa.mp4", crp_status: "aprovado" },
      });
      await prisma.professional_subscription.create({
        data: { psychologist_id: profile.id, plan_id: prefix, status: "ativa" },
      });
    }
    await prisma.community.create({ data: { id: prefix, name: "Integration only", slug: prefix } });
    await prisma.community_post.create({
      data: {
        id: prefix,
        community_id: prefix,
        author_id: patient,
        title: "PRIVATE POST MUST NOT BE EMAILED",
        content: "Integration only",
      },
    });
    await prisma.post_reply.createMany({
      data: [
        {
          id: `${prefix}-text`,
          post_id: prefix,
          author_id: pros[3],
          content: "text only",
          createdAt: at(-1000),
        },
        ...[0, 1, 2, 4, 5].map((i) => ({
          id: `${prefix}-video-${i}`,
          post_id: prefix,
          author_id: pros[i],
          content: "Integration only",
          media_type: "video",
          media_url: "/qa.mp4",
          createdAt: at(i === 2 ? TESTIMONIAL_WINDOW_MS : i * 1000),
        })),
        {
          id: `${prefix}-duplicate`,
          post_id: prefix,
          author_id: pros[0],
          content: "Integration only",
          media_type: "video",
          media_url: "/qa.mp4",
          createdAt: at(100),
        },
      ],
    });
    await prisma.professional_review.create({
      data: {
        psychologist_id: pros[4],
        author_id: patient,
        rating: 5,
        comment: "Integration only",
        status: "oculta",
      },
    });
    await prisma.post_reply.update({ where: { id: `${prefix}-video-5` }, data: { deleted: true } });
    await queue(`${prefix}-text`, pros[3]);
    assert.equal(await prisma.notification_delivery.count({ where: { user_id: patient } }), 0);
    await Promise.all([queue(`${prefix}-video-0`), queue(`${prefix}-video-0`)]);
    const delivery = await prisma.notification_delivery.findUniqueOrThrow({
      where: { id: reviewEmailId(patient, prefix) },
    });
    assert.equal(delivery.createdAt.getTime(), start.getTime());
    await queue(`${prefix}-video-2`, pros[2]);
    assert.equal(await prisma.notification_delivery.count({ where: { user_id: patient } }), 1);
    await deliverReviewEmails(at(TESTIMONIAL_WINDOW_MS - 1), dependencies);
    assert.equal(sends.length, 0);
    await Promise.all([
      deliverReviewEmails(at(TESTIMONIAL_WINDOW_MS), dependencies),
      deliverReviewEmails(at(TESTIMONIAL_WINDOW_MS), dependencies),
    ]);
    assert.equal(sends.length, 1);
    const html = sends[0].messageProps.review_invitation_html;
    assert.match(html, /as respostas foram úteis/);
    assert.equal((html.match(/>Avaliar</g) ?? []).length, 2);
    assert.ok(html.includes(pros[0]) && html.includes(pros[1]));
    for (const i of [2, 3, 4, 5]) assert.ok(!html.includes(pros[i]));
    assert.ok(!html.includes("PRIVATE POST"));
    await queue(`${prefix}-video-2`, pros[2]);
    await deliverReviewEmails(at(TESTIMONIAL_WINDOW_MS * 3), dependencies);
    assert.equal(sends.length, 1);
    console.log(
      "PASS: real PostgreSQL window, concurrency, text/late/deleted/reviewed exclusions, deduplication and no second email",
    );
  } finally {
    await prisma.community.deleteMany({ where: { id: prefix } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await prisma.subscription_plan.deleteMany({ where: { id: prefix } });
    await prisma.$disconnect();
  }
}
void main().catch((error: unknown) => {
  const details = error as { code?: string; stack?: string; actual?: unknown; expected?: unknown };
  console.error("Review email local integration failed", {
    code: details.code,
    location: details.stack?.match(/review-email\.integration\.ts:\d+:\d+/)?.[0],
    actual: typeof details.actual === "number" ? details.actual : undefined,
    expected: typeof details.expected === "number" ? details.expected : undefined,
  });
  process.exitCode = 1;
});
