import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import nodemailer from "nodemailer";
import type prisma from "@/infra/database/prisma";
import { renderTemplate } from "@/modules/api/config/nodemailer/send";
import { TESTIMONIAL_WINDOW_MS } from "./pending-testimonial-invitation";
import { deliverReviewEmails, reviewEmailId } from "./review-email";
import { reviewEmailMessage, reviewEmailPath } from "./review-email-message";

const originalFlag = process.env.REVIEW_EMAIL_ENABLED;
const originalUrl = process.env.WEB_URL;
afterEach(() => {
  if (originalFlag === undefined) delete process.env.REVIEW_EMAIL_ENABLED;
  else process.env.REVIEW_EMAIL_ENABLED = originalFlag;
  if (originalUrl === undefined) delete process.env.WEB_URL;
  else process.env.WEB_URL = originalUrl;
});
const professional = {
  id: "professional & 1",
  name: '<Ana & "B">',
  gender: "feminino",
  verified: true,
};

test("badge is embedded as a PNG CID attachment in the actual MIME message", async () => {
  process.env.WEB_URL = "https://lectum.example";
  const message = reviewEmailMessage("patient@example.test", "Ana", [professional])!;
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  try {
    const result = await transport.sendMail({
      from: "sender@example.invalid",
      to: message.to,
      subject: message.subject,
      html: renderTemplate(
        readFileSync("templates/transactional.hbs", "utf8"),
        message.messageProps,
      ),
      attachments: message.attachments,
    });
    const mime = result.message.toString();
    assert.match(mime, /Content-ID: <lectum-verified>/);
    assert.match(mime, /Content-Type: image\/png/);
    assert.match(mime, /Content-Disposition: inline/);
  } finally {
    transport.close();
  }
});

test("approved singular/plural email escapes names, uses real badge attachment and modal links", () => {
  process.env.WEB_URL = "https://lectum.example";
  for (const list of [
    [professional],
    [professional, { ...professional, id: "2", gender: "masculino", verified: false }],
  ]) {
    const message = reviewEmailMessage("patient@example.test", "<Paciente>", list)!;
    const html = renderTemplate(
      readFileSync("templates/transactional.hbs", "utf8"),
      message.messageProps,
    );
    assert.equal(message.subject, "As respostas que você recebeu foram úteis?");
    assert.match(html, /&lt;Paciente&gt;/);
    assert.match(html, /&lt;Ana &amp; &quot;B&quot;&gt;/);
    assert.equal((html.match(/>Avaliar</g) ?? []).length, list.length);
    assert.match(html, list.length === 1 ? /a resposta foi útil/ : /as respostas foram úteis/);
    assert.match(html, list.length === 1 ? /com o profissional\./ : /com os profissionais\./);
    assert.match(html, /Psicóloga/);
    assert.equal((html.match(/cid:lectum-verified/g) ?? []).length, 1);
    assert.equal(message.attachments.length, 1);
    assert.ok(readFileSync(message.attachments[0].path).length > 0);
    assert.doesNotMatch(html, /CRP|FFF4CC|FFE066|Equipe Lectum/);
    assert.match(html, /border-top:1px solid #dce2e9;border-bottom/);
    const url = new URL(reviewEmailPath(professional.id), "https://lectum.example");
    assert.equal(url.searchParams.get("psychologist_id"), professional.id);
    assert.equal(url.searchParams.get("view"), "modal");
  }
  assert.equal(reviewEmailMessage("p@example.test", "", []), null);
  delete process.env.WEB_URL;
  assert.equal(reviewEmailMessage("p@example.test", "", [professional]), null);
});

function setup(
  options: { confirmed?: boolean; prefs?: unknown; empty?: boolean; throws?: boolean } = {},
) {
  process.env.REVIEW_EMAIL_ENABLED = "true";
  process.env.WEB_URL = "https://lectum.example";
  const start = new Date("2026-12-13T12:00:00Z");
  let status = "queued";
  let reason: unknown;
  const sends: unknown[] = [];
  let query: unknown;
  const author = { id: "professional", name: "Professional", psychologist_profile: null };
  const db = {
    editorial_schedule: { findUnique: async () => null },
    notification_delivery: {
      findMany: async (args: { where: { createdAt: { lte: Date } } }) =>
        status === "queued" && start <= args.where.createdAt.lte
          ? [
              {
                id: "delivery",
                user_id: "patient",
                createdAt: start,
                metadata: { post_id: "post" },
              },
            ]
          : [],
      updateMany: async ({ data }: { data: { status: string; failure_reason?: unknown } }) => {
        if (status !== "queued") return { count: 0 };
        status = data.status;
        reason = data.failure_reason;
        return { count: 1 };
      },
      update: async ({ data }: { data: { status: string; failure_reason?: unknown } }) => {
        status = data.status;
        reason = data.failure_reason;
      },
    },
    user: {
      findFirst: async () => ({
        name: "Patient",
        email: "patient@example.test",
        confirmed: options.confirmed ?? true,
        notification_preference: { prefs: options.prefs },
      }),
    },
    post_reply: {
      findMany: async (args: unknown) => {
        query = args;
        return options.empty ? [] : [{ author }, { author }];
      },
    },
  } as unknown as Pick<
    typeof prisma,
    "notification_delivery" | "user" | "post_reply" | "editorial_schedule"
  >;
  const deps = {
    db,
    configured: () => true,
    send: async (message: unknown) => {
      sends.push(message);
      if (options.throws) throw new Error("provider failure");
      return true;
    },
  };
  return { start, deps, sends, status: () => status, reason: () => reason, query: () => query };
}

test("waits 24 hours, deduplicates professionals and claims atomically across workers", async () => {
  const state = setup();
  await deliverReviewEmails(
    new Date(state.start.getTime() + TESTIMONIAL_WINDOW_MS - 1),
    state.deps,
  );
  assert.equal(state.sends.length, 0);
  const due = new Date(state.start.getTime() + TESTIMONIAL_WINDOW_MS);
  await Promise.all([deliverReviewEmails(due, state.deps), deliverReviewEmails(due, state.deps)]);
  await deliverReviewEmails(new Date(due.getTime() + TESTIMONIAL_WINDOW_MS), state.deps);
  assert.equal(state.sends.length, 1);
  assert.equal(state.status(), "sent");
  const message = state.sends[0] as ReturnType<typeof reviewEmailMessage>;
  assert.equal((message!.messageProps.review_invitation_html.match(/>Avaliar</g) ?? []).length, 1);
  const query = state.query() as {
    where: {
      createdAt: { lt: Date; gte: Date };
      media_type: string;
      parent_reply_id: null;
      author: unknown;
      post: unknown;
    };
  };
  assert.equal(query.where.createdAt.lt.getTime(), due.getTime());
  assert.equal(query.where.createdAt.gte.getTime(), state.start.getTime());
  assert.equal(query.where.media_type, "video");
  assert.equal(query.where.parent_reply_id, null);
  assert.match(JSON.stringify(query.where.author), /received_reviews/);
  assert.match(JSON.stringify(query.where.post), /notification_mutes/);
});

test("skips opted-out, unconfirmed and already-reviewed recipients", async () => {
  for (const options of [
    { confirmed: false },
    { prefs: { nova_resposta: { enabled: false } } },
    { prefs: { nova_resposta: { enabled: true, email: false } } },
    { empty: true },
  ]) {
    const state = setup(options);
    await deliverReviewEmails(new Date(state.start.getTime() + TESTIMONIAL_WINDOW_MS), state.deps);
    assert.equal(state.sends.length, 0);
    assert.equal(state.status(), "skipped");
    assert.ok(state.reason());
  }
});

test("disabled flag/provider never claims; ambiguous provider errors never retry", async () => {
  const state = setup({ throws: true });
  const due = new Date(state.start.getTime() + TESTIMONIAL_WINDOW_MS);
  delete process.env.REVIEW_EMAIL_ENABLED;
  await deliverReviewEmails(due, state.deps);
  assert.equal(state.status(), "queued");
  process.env.REVIEW_EMAIL_ENABLED = "true";
  await deliverReviewEmails(due, { ...state.deps, configured: () => false });
  assert.equal(state.status(), "queued");
  await deliverReviewEmails(due, state.deps);
  await deliverReviewEmails(due, state.deps);
  assert.equal(state.sends.length, 1);
  assert.equal(state.status(), "failed");
  assert.equal(state.reason(), "email_send_failed");
  assert.equal(reviewEmailId("patient", "post"), reviewEmailId("patient", "post"));
  assert.notEqual(reviewEmailId("patient", "post"), reviewEmailId("patient", "other"));
});
