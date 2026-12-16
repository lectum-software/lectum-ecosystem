import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer, type Socket } from "node:net";
import { test } from "node:test";

test("referral SMTP fault injection: atomic send, unknown delivery and interrupted worker", {
  skip: process.env.LECTUM_REFERRAL_DB_TESTS !== "true",
  timeout: 60_000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55439");
  assert.equal(url.pathname, "/lectum_referral_test");
  const run = randomUUID();
  let received = 0;
  let dropAcknowledgement = false;
  const sockets = new Set<Socket>();
  // Local SMTP fault-injection sink. Never forwards mail or stores the message body.
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    socket.on("close", () => sockets.delete(socket));
    socket.setEncoding("utf8");
    socket.setTimeout(10_000, () => socket.destroy());
    socket.write("220 local-test ESMTP\r\n");
    let buffer = "";
    let data = false;
    socket.on("data", (chunk: string) => {
      buffer += chunk;
      while (buffer.includes("\r\n")) {
        const end = buffer.indexOf("\r\n");
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data) {
          if (line !== ".") continue;
          data = false;
          received++;
          if (dropAcknowledgement) {
            socket.destroy();
            return;
          }
          socket.write("250 Accepted\r\n");
        } else if (/^EHLO/.test(line)) socket.write("250-local-test\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH/.test(line)) socket.write("235 Authenticated\r\n");
        else if (line === "DATA") {
          data = true;
          socket.write("354 Send message\r\n");
        } else if (line === "QUIT") socket.end("221 Bye\r\n");
        else socket.write("250 OK\r\n");
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const values = {
    NODE_ENV: "test",
    WEB_URL: "https://lectum.example",
    JWT_SECRET_KEY: randomUUID() + randomUUID(),
    STRIPE_ENV: "test",
    STRIPE_ACCOUNT_ID: `acct_${run}`,
    BILLING_REFERRAL_NOTICES_ENABLED: "true",
    EMAIL_API_HOST: "127.0.0.1",
    EMAIL_API_PORT: String(address.port),
    EMAIL_API_SECURE: "false",
    EMAIL_API_EMAIL: "local@example.invalid",
    EMAIL_API_KEY: "local-test-only",
    EMAIL_API_SENDER: "local@example.invalid",
    EMAIL_API_NAME: "Local QA",
    SYSTEM_NAME: "Local QA",
  };
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  const { default: db } = await import("@/infra/database/prisma");
  const { processReferralNotices } = await import("./notifications");
  let userId: string | undefined;
  try {
    const user = await db.user.create({
      data: {
        email: `${run}@example.invalid`,
        name: "Local QA",
        role: "psicologo",
        active: true,
        confirmed: true,
        account_status: "active",
      },
    });
    userId = user.id;
    const enqueue = (status = "queued", accountId = values.STRIPE_ACCOUNT_ID) =>
      db.notification_delivery.create({
        data: {
          user_id: user.id,
          source: "automatic",
          trigger_key: "professional_referral",
          channel: "email",
          status,
          metadata: { mode: "test", accountId, event: { kind: "earned" } },
        },
      });
    const confirmed = await enqueue();
    await Promise.all([processReferralNotices(), processReferralNotices()]);
    assert.equal(received, 1);
    assert.equal(
      (await db.notification_delivery.findUniqueOrThrow({ where: { id: confirmed.id } })).status,
      "sent",
    );
    dropAcknowledgement = true;
    const unknown = await enqueue();
    await processReferralNotices();
    const outcome = await db.notification_delivery.findUniqueOrThrow({ where: { id: unknown.id } });
    assert.equal(outcome.status, "failed");
    assert.equal(outcome.failure_reason, "email_delivery_unknown_review_required");
    assert.equal(outcome.sent_at, null);
    assert.equal(received, 2, "message body arrived but SMTP acknowledgement was lost");
    const abandoned = await enqueue("sending");
    await db.notification_delivery.update({
      where: { id: abandoned.id },
      data: {
        updatedAt: new Date(Date.now() - 6 * 60_000),
      },
    });
    const foreign = await enqueue("queued", `acct_other_${run}`);
    await processReferralNotices();
    await processReferralNotices();
    assert.equal(
      received,
      2,
      "neither an ambiguous nor abandoned send may be retried automatically",
    );
    assert.equal(
      (await db.notification_delivery.findUniqueOrThrow({ where: { id: abandoned.id } }))
        .failure_reason,
      "email_delivery_unknown_review_required",
    );
    assert.equal(
      (await db.notification_delivery.findUniqueOrThrow({ where: { id: foreign.id } })).status,
      "queued",
    );
  } finally {
    if (userId) {
      await db.notification_delivery.deleteMany({ where: { user_id: userId } });
      await db.user.delete({ where: { id: userId } });
    }
    await db.$disconnect();
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
