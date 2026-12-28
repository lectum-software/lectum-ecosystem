import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";

test("HTTP/PostgreSQL: all navigation actions require fresh measurement permission", {
  skip: process.env.NAVIGATION_CONSENT_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.protocol, "postgresql:");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  assert.equal(url.search, "");
  assert.equal(process.env.NODE_ENV, "test");
  assert.equal(process.env.JWT_SECRET_KEY, "test-only-navigation-consent-secret");

  let base = "";
  let externalAttempts = 0;
  const nativeFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (...[input, init]: Parameters<typeof fetch>) => {
    const target = new URL(input instanceof Request ? input.url : String(input));
    if (!base || target.origin !== base) {
      externalAttempts++;
      throw new Error("external_request_forbidden");
    }
    return nativeFetch(input, init);
  });
  const { default: db } = await import("@/infra/database/prisma");
  const { default: routes } = await import("@/modules/api/public/analytics/action");
  const { generateToken } = await import("@/modules/api/middlewares/_auth/utils/generateToken");
  const { MARKETING_CONSENT_POLICY } = await import("@/modules/marketing/consent-policy");
  const { default: i18n } = await import("@/main/server/i18n");
  if (!i18n.isInitialized)
    await new Promise<void>((resolve) => i18n.on("initialized", () => resolve()));
  const userId = randomUUID();
  const device = randomUUID();
  const visitor = randomUUID();
  const session = randomUUID();
  const token = generateToken({ id: userId, email: `${userId}@example.invalid` }, "user", device);
  const credentials = { authorization: `Bearer ${token}`, "x-device": device };
  const cookieCredentials = {
    cookie: `lectum_user_session=${token}`,
    "x-requested-with": "Lectum-User-Cookie-Auth",
    "x-device": device,
  };
  const app = express();
  app.use(express.json());
  app.use("/actions", routes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const actionTypes = [
    "psychologist_directory_filter_search",
    "psychologist_profile_publications_tab_open",
    "psychologist_profile_reviews_tab_open",
    "psychologist_video_favorite",
    "psychologist_video_profile_access",
    "psychologist_video_share",
    "pwa_install_prompt_accepted",
    "pwa_installed",
    "whatsapp_click",
    "psychologist_video_whatsapp_click",
  ];
  const action = async (
    actionType: string,
    headers: Record<string, string>,
    allowed: boolean | undefined,
    eventId = randomUUID(),
  ) => {
    const response = await fetch(`${base}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        visitor_id: visitor,
        session_id: session,
        event_id: eventId,
        action_type: actionType,
        measurement_allowed: allowed,
      }),
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(response.status, 200);
    const body = (await response.json()) as { data: { tracked: boolean } };
    return body.data.tracked;
  };
  const snapshot = async () => ({
    sessions: await db.visitor_session.findMany({ where: { visitor_id: visitor } }),
    actions: await db.important_action_event.findMany({
      where: { visitor_id: visitor },
      orderBy: { id: "asc" },
    }),
  });
  const grant = async () => {
    const data = {
      document_version: MARKETING_CONSENT_POLICY.documentVersion!,
      granted_at: new Date(),
      expires_at: new Date(Date.now() + 3600000),
      revoked_at: null,
    };
    await db.marketing_consent.upsert({
      where: { user_id: userId },
      create: { user_id: userId, ...data },
      update: data,
    });
  };
  try {
    // A professional account exercises the same consent gate without scheduling patient marketing.
    await db.user.create({
      data: {
        id: userId,
        email: `${userId}@example.invalid`,
        name: "Navigation QA",
        role: "psicologo",
        active: true,
        confirmed: true,
      },
    });
    await db.user_token.create({ data: { user_id: userId, device_id: device, token } });
    for (const type of actionTypes) {
      for (const headers of [{}, credentials, cookieCredentials]) {
        for (const allowed of [undefined, false])
          assert.equal(await action(type, headers, allowed), false);
      }
      assert.equal(await action(type, credentials, true), false, "account has no server consent");
    }
    assert.deepEqual(await snapshot(), { sessions: [], actions: [] });

    for (const type of actionTypes) assert.equal(await action(type, {}, true), true);
    const anonymous = await snapshot();
    assert.equal(anonymous.actions.length, actionTypes.length);
    assert.ok(anonymous.actions.every((row) => row.user_id === null));
    for (const type of actionTypes) {
      assert.equal(await action(type, credentials, true), false);
      assert.equal(await action(type, {}, false), false);
    }
    assert.deepEqual(
      await snapshot(),
      anonymous,
      "refusal cannot link or refresh anonymous history",
    );

    await grant();
    for (const type of actionTypes) {
      for (const allowed of [undefined, false])
        assert.equal(await action(type, credentials, allowed), false);
      assert.equal(await action(type, { ...credentials, "x-device": randomUUID() }, true), false);
      assert.equal(await action(type, { cookie: "lectum_user_session=invalid" }, true), false);
    }
    assert.deepEqual(await snapshot(), anonymous);
    for (const type of actionTypes) assert.equal(await action(type, cookieCredentials, true), true);
    const accepted = await snapshot();
    assert.equal(accepted.actions.length, actionTypes.length * 2);
    assert.ok(accepted.actions.every((row) => row.user_id === userId));
    assert.equal(accepted.sessions[0].user_id, userId);
    const event = randomUUID();
    assert.equal(await action("whatsapp_click", credentials, true, event), true);
    assert.equal(await action("whatsapp_click", credentials, true, event), true);
    assert.equal((await snapshot()).actions.length, accepted.actions.length + 1);

    for (const update of [
      { revoked_at: new Date() },
      { revoked_at: null, expires_at: new Date(Date.now() - 1000) },
      { document_version: "outdated", expires_at: new Date(Date.now() + 3600000) },
    ]) {
      await db.marketing_consent.update({ where: { user_id: userId }, data: update });
      const before = await snapshot();
      for (const type of actionTypes) assert.equal(await action(type, credentials, true), false);
      assert.deepEqual(await snapshot(), before);
    }
    assert.equal(externalAttempts, 0);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    try {
      await db.important_action_event.deleteMany({ where: { visitor_id: visitor } });
      await db.visitor_session.deleteMany({ where: { visitor_id: visitor } });
      await db.user_token.deleteMany({ where: { user_id: userId } });
      await db.user.deleteMany({ where: { id: userId } });
    } finally {
      await db.$disconnect();
    }
  }
});
