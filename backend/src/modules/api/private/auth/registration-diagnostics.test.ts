import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { afterEach, mock, test } from "node:test";
import nodemailer from "nodemailer";
import type { user } from "@/interfaces/objects";

process.env.JWT_SECRET_KEY ||= randomBytes(32).toString("hex");
process.env.DATABASE_URL ||= "postgresql://postgres@127.0.0.1:55432/postgres";
const dependencies = (async () => ({
  prisma: (await import("@/infra/database/prisma")).default,
  LoginRepository: (await import("@/modules/api/public/auth/login/repositories/LoginRepository"))
    .LoginRepository,
  VerifyRepository: (await import("./code/repositories/ConfirmRepository")).ConfirmRepository,
  SendRepository: (await import("./confirm/repositories/ConfirmRepository")).ConfirmRepository,
  verify: (await import("./code/use-cases/services")).default,
  sendCode: (await import("./confirm/use-cases/services")).default,
  recordRegistrationConfirmation: (await import("./registration-diagnostics"))
    .recordRegistrationConfirmation,
}))();

let restoreAudit: (() => void) | undefined;
afterEach(() => {
  restoreAudit?.();
  restoreAudit = undefined;
  mock.restoreAll();
});

const stubAudit = async (
  create: (input: { data: Record<string, unknown> }) => Promise<unknown>,
) => {
  const { prisma } = await dependencies;
  const original = prisma.log__user.create;
  prisma.log__user.create = create as unknown as typeof original;
  restoreAudit = () => {
    prisma.log__user.create = original;
  };
};

const fixture = () =>
  ({
    id: "test-user",
    email: "test@example.test",
    name: "Test",
    confirmed: false,
    confirm_date: new Date(),
  }) as user;

const captureEvents = async () => {
  const events: string[] = [];
  await stubAudit(async ({ data }) => {
    assert.deepEqual(Object.keys(data).sort(), ["action", "createdAt", "ref_id"]);
    events.push(String(data.action));
    return {};
  });
  return events;
};

test("audit failures do not break authentication and do not expose provider details", async () => {
  const { recordRegistrationConfirmation } = await dependencies;
  await stubAudit(async () => {
    throw new Error("private detail");
  });
  const warning = mock.method(console, "warn", () => {});
  await recordRegistrationConfirmation("test-user", "confirmed");
  assert.equal(warning.mock.calls.length, 1);
  assert.doesNotMatch(JSON.stringify(warning.mock.calls[0].arguments), /private detail/);
});

test("verification records incorrect, expired, device, concurrency and success results", async () => {
  const { verify, VerifyRepository, LoginRepository } = await dependencies;
  const events = await captureEvents();
  const input = { auth: fixture(), p: { code: "123456" }, headers: { "x-device": "test-device" } };
  const lookup = mock.method(VerifyRepository.prototype, "findByConfirm", async () => null);
  assert.equal((await verify(input)).status, 400);
  assert.ok(events.at(-1)?.endsWith("code_incorrect"));

  lookup.mock.mockImplementation(async () => ({ ...fixture(), confirm_date: new Date(0) }));
  assert.equal((await verify(input)).status, 403);
  assert.ok(events.at(-1)?.endsWith("code_expired"));

  assert.equal((await verify({ ...input, headers: {} })).status, 403);
  assert.ok(events.at(-1)?.endsWith("device_unavailable"));

  lookup.mock.mockImplementation(async () => fixture());
  const consume = mock.method(VerifyRepository.prototype, "consume", async () => false);
  assert.equal((await verify(input)).status, 400);
  assert.ok(events.at(-1)?.endsWith("code_incorrect"));

  consume.mock.mockImplementation(async () => true);
  mock.method(LoginRepository.prototype, "hidrate", async () => fixture());
  assert.equal((await verify(input)).status, 200);
  assert.ok(events.at(-1)?.endsWith("confirmed"));
});

test("sending records accepted versus failed, without inferring recipient delivery", async () => {
  const { sendCode, LoginRepository, SendRepository } = await dependencies;
  const original = { ...process.env };
  try {
    const events = await captureEvents();
    mock.method(LoginRepository.prototype, "findByEmail", async () => fixture());
    mock.method(SendRepository.prototype, "confirmCode", async () => true);
    process.env.EMAIL_API_HOST = "";
    assert.equal((await sendCode({ auth: fixture() })).status, 503);
    assert.ok(events.at(-1)?.endsWith("send_failed"));

    Object.assign(process.env, {
      EMAIL_API_HOST: "localhost",
      EMAIL_API_PORT: "2525",
      EMAIL_API_EMAIL: "test@example.test",
      EMAIL_API_KEY: "test-only",
      EMAIL_API_SENDER: "test@example.test",
    });
    let reject = false;
    mock.method(nodemailer, "createTransport", () => ({
      use() {},
      sendMail(
        _options: unknown,
        done: (error: Error | null, info?: { accepted: string[] }) => void,
      ) {
        done(reject ? new Error("test failure") : null, { accepted: ["test@example.test"] });
      },
    }));
    assert.equal((await sendCode({ auth: fixture() })).status, 200);
    assert.ok(events.at(-1)?.endsWith("send_accepted"));
    reject = true;
    assert.equal((await sendCode({ auth: fixture() })).status, 503);
    assert.ok(events.at(-1)?.endsWith("send_failed"));
  } finally {
    for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
    Object.assign(process.env, original);
  }
});
