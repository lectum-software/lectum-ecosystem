import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import nodemailer from "nodemailer";
import { renderTemplate } from "@/modules/api/config/nodemailer/send";
import { type ReferralEmailEvent, referralEmailMessage } from "./email-message";

const original = process.env.WEB_URL;
afterEach(() => {
  if (original === undefined) delete process.env.WEB_URL;
  else process.env.WEB_URL = original;
});
const start = new Date("2026-12-10T12:00:00Z");
const end = new Date("2027-01-09T12:00:00Z");
test("all referral emails render through the existing transactional template and real MIME transport", async () => {
  process.env.WEB_URL = "https://lectum.example";
  const events: ReferralEmailEvent[] = [
    { kind: "registered" },
    { kind: "earned" },
    { kind: "used", periodStart: start, periodEnd: end },
    { kind: "first_charge_reminder", chargeAt: end, amountCents: 5990, currency: "BRL" },
  ];
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  try {
    for (const event of events) {
      const message = referralEmailMessage("local@example.invalid", "<Ana & B>", event)!;
      assert.equal(message.template, "transactional");
      const html = renderTemplate(
        readFileSync("templates/transactional.hbs", "utf8"),
        message.messageProps,
      );
      assert.match(html, /&lt;Ana &amp; B&gt;/);
      assert.doesNotMatch(html, /<Ana/);
      assert.match(html, /Poppins/);
      assert.match(html, /#004df5/);
      assert.match(html, /Esta mensagem se refere/);
      assert.match(message.messageProps.url!, /^https:\/\/lectum\.example\/app\/profissional\//);
      const result = await transport.sendMail({
        from: "test@example.invalid",
        to: message.to,
        subject: message.subject,
        html,
      });
      assert.match(result.message.toString(), /Content-Type: text\/html/);
    }
  } finally {
    transport.close();
  }
});
test("messages reject invalid amounts, periods and missing public origin", () => {
  process.env.WEB_URL = "https://lectum.example";
  for (const amountCents of [0, -1, NaN, 59.9, Infinity]) {
    assert.equal(
      referralEmailMessage("test@example.invalid", "Ana", {
        kind: "first_charge_reminder",
        chargeAt: end,
        amountCents,
        currency: "BRL",
      }),
      null,
    );
  }
  assert.equal(
    referralEmailMessage("test@example.invalid", "Ana", {
      kind: "used",
      periodStart: end,
      periodEnd: start,
    }),
    null,
  );
  const message = referralEmailMessage("test@example.invalid", "Ana", {
    kind: "first_charge_reminder",
    chargeAt: end,
    amountCents: 2990,
    currency: "BRL",
  })!;
  assert.match(message.messageProps.invited_description!, /29,90/);
  assert.match(message.messageProps.invited_description!, /09\/01\/2027/);
  delete process.env.WEB_URL;
  assert.equal(referralEmailMessage("test@example.invalid", "Ana", { kind: "registered" }), null);
});
