import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import nodemailer from "nodemailer";
import { renderTemplate } from "@/modules/api/config/nodemailer/send";
import { courtesyEmailMessageProps } from "./courtesy-email-message";
import { buildCourtesyNotice } from "./courtesy-notice-policy";

const template = readFileSync("templates/transactional.hbs", "utf8");

test("courtesy notices use the reply email layout for every stage and billing state", async () => {
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  try {
    for (const days of [7, 3, 1]) {
      for (const scheduled of [false, true]) {
        for (const amountCents of [null, 2990]) {
          const notice = buildCourtesyNotice({
            end: new Date("2026-12-25T12:00:00Z"),
            days,
            scheduled,
            amountCents,
          });
          const url = `https://lectum.example${notice.href}`;
          const props = courtesyEmailMessageProps("test@example.invalid", url, notice);
          assert.equal(props.hello, notice.title);
          assert.equal(props.template_name, notice.title);
          assert.equal(props.invited_description, notice.body);
          assert.equal(props.btn_accept_invite, notice.action);
          assert.equal(props.url, url);
          assert.equal(props.html, undefined);
          assert.equal(props.reply_notification, true);
          const html = renderTemplate(template, { ...props, system: "Lectum" });
          assert.match(html, /Poppins/);
          assert.match(html, /background-color: #004df5/);
          assert.match(html, /margin: 38px 0 0/);
          assert.match(html, /Enviado por Lectum/);
          assert.match(html, /período de cortesia/);
          assert.doesNotMatch(html, /class='html'/);
          assert.ok(html.includes(notice.body));
          const result = await transport.sendMail({
            from: "test@example.invalid",
            to: props.email,
            subject: notice.title,
            html,
          });
          assert.match(result.message.toString(), /Content-Type: text\/html/);
        }
      }
    }
  } finally {
    transport.close();
  }
});

test("courtesy content is escaped and delivery uses the shared message builder", () => {
  const notice = buildCourtesyNotice({
    end: new Date("2026-12-25T12:00:00Z"),
    days: 1,
    scheduled: false,
    amountCents: null,
  });
  const html = renderTemplate(
    template,
    courtesyEmailMessageProps("test@example.invalid", "https://lectum.example", {
      ...notice,
      body: "<b>Teste & texto</b>",
    }),
  );
  assert.match(html, /&lt;b&gt;Teste &amp; texto&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>Teste/);
  const source = readFileSync("src/modules/billing/courtesy-notices.ts", "utf8");
  assert.match(source, /messageProps: courtesyEmailMessageProps\(user.email, url, notice\)/);
  assert.match(source, /template: "transactional"/);
  assert.match(source, /transportTimeoutMs: 30_000/);
});
