import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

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
