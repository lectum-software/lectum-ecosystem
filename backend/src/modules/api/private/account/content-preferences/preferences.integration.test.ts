import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

test("theme settings HTTP uses authenticated ownership and persists explicit clearing", {
  skip: process.env.THEME_PREFERENCES_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const { default: optionalAuth } = await import("@/modules/api/middlewares/optional-auth");
  const { getJwtSecret, JWT_ALGORITHM } = await import(
    "@/modules/api/middlewares/_auth/utils/jwt-secret"
  );
  const { default: routes } = await import("./index");
  const { readThemePreferences, saveThemePreferences, addThemeInterest } = await import(
    "./repository"
  );
  const { HiddenThemesRepository } = await import("./hidden-themes");
  const users = [randomUUID(), randomUUID()];
  const ids = [randomUUID(), randomUUID()];
  const device = randomUUID();
  const app = express();
  app.use(express.json(), optionalAuth);
  app.use("/preferences", routes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/preferences`;
  const request = (body: unknown, token?: string) =>
    fetch(`${base}/theme-selection`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}`, "x-device": device } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  const schema = z.object({
    data: z.object({ action: z.enum(["select", "skip"]), communityIds: z.array(z.string()) }),
  });
  try {
    for (const id of users)
      await db.user.create({
        data: { id, name: "QA theme editor", email: `${id}@example.invalid` },
      });
    for (const id of ids)
      await db.community.create({
        data: { id, name: "QA theme editor", slug: id, description: "Isolated fixture" },
      });
    const token = jwt.sign(
      { id: users[0], email: `${users[0]}@example.invalid`, type: "user", device_id: device },
      getJwtSecret(),
      { algorithm: JWT_ALGORITHM, expiresIn: "5m" },
    );
    await db.user_token.create({ data: { user_id: users[0], device_id: device, token } });
    assert.equal((await request({ communityIds: ids })).status, 401);
    assert.equal((await request({ communityIds: ids, userId: users[1] }, token)).status, 400);
    const saved = await request({ communityIds: [ids[0], ids[0]] }, token);
    assert.equal(saved.status, 200);
    assert.equal(saved.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(schema.parse(await saved.json()).data, {
      action: "select",
      communityIds: [ids[0]],
    });
    const hidden = new HiddenThemesRepository();
    assert.equal(await hidden.set(users[0], { communityId: ids[1], hidden: true }), true);
    const cleared = await request({ communityIds: [] }, token);
    assert.equal(cleared.status, 200);
    assert.deepEqual(schema.parse(await cleared.json()).data, { action: "skip", communityIds: [] });
    assert.deepEqual(await readThemePreferences(users[0]), { action: "skip", communityIds: [] });
    assert.equal((await readThemePreferences(users[1])).action, "unselected");
    assert.deepEqual([...(await hidden.list(users[0]))], [ids[1]]);
    assert.equal(await db.community_member.count({ where: { user_id: { in: users } } }), 0);
    assert.equal((await request({ communityIds: ids }, token)).status, 200);
    await saveThemePreferences(users[0], { action: "skip", communityIds: [] });
    assert.deepEqual((await readThemePreferences(users[0])).communityIds, ids);
    await db.community.update({ where: { id: ids[1] }, data: { active: false } });
    assert.equal((await request({ communityIds: [ids[1]] }, token)).status, 409);
    assert.deepEqual((await readThemePreferences(users[0])).communityIds, ids);
    // Serializable replacement/addition leaves a complete valid state, not a torn write.
    const [replaced, added] = await Promise.all([
      request({ communityIds: [] }, token),
      addThemeInterest(users[0], ids[0]),
    ]);
    assert.equal(replaced.status, 200);
    assert.ok(added);
    const final = await readThemePreferences(users[0]);
    assert.ok(
      final.action === "skip" ||
        (final.action === "select" &&
          final.communityIds.length === 1 &&
          final.communityIds[0] === ids[0]),
    );
    assert.equal((await request({ communityIds: [] }, token)).status, 200);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.community.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});

test("theme preferences persist per account without following; skip cannot overwrite selection", {
  skip: process.env.THEME_PREFERENCES_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const { readThemePreferences, saveThemePreferences, CONTENT_PREFERENCE_TYPE } = await import(
    "./repository"
  );
  const users = [randomUUID(), randomUUID()];
  const communityId = randomUUID();
  try {
    for (const id of users)
      await db.user.create({ data: { id, name: "QA themes", email: `${id}@example.invalid` } });
    await db.community.create({
      data: { id: communityId, name: "QA theme", slug: communityId, description: "Isolated test" },
    });
    assert.equal((await readThemePreferences(users[0])).action, "unselected");
    assert.equal(
      await saveThemePreferences(users[0], { action: "select", communityIds: ["missing"] }),
      null,
    );
    await Promise.all([
      saveThemePreferences(users[0], { action: "select", communityIds: [communityId] }),
      saveThemePreferences(users[0], { action: "skip", communityIds: [] }),
    ]);
    assert.deepEqual(await readThemePreferences(users[0]), {
      action: "select",
      communityIds: [communityId],
    });
    assert.equal((await readThemePreferences(users[1])).action, "unselected");
    assert.equal(
      await db.user_background.count({
        where: { user_id: users[0], type: CONTENT_PREFERENCE_TYPE },
      }),
      1,
    );
    assert.equal(await db.community_member.count({ where: { user_id: { in: users } } }), 0);
    await db.community.update({ where: { id: communityId }, data: { active: false } });
    assert.equal(
      await saveThemePreferences(users[1], { action: "select", communityIds: [communityId] }),
      null,
    );
    // Keep completion even when a previously selected community becomes unavailable.
    assert.equal((await readThemePreferences(users[0])).action, "select");
  } finally {
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.community.deleteMany({ where: { id: communityId } });
    await db.$disconnect();
  }
});
