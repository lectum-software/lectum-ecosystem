import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/external/generated/prisma/client";
import { EDITORIAL_EMAIL, type EditorialSnapshot } from "./policy";
import { EditorialRepository } from "./repository";

test("persistent queue: authorization, batch rollback, restart, due time, concurrency and cancellation", {
  skip: process.env.EDITORIAL_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL || "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, process.env.EDITORIAL_DB_TEST_PORT ?? "55439");
  assert.equal(url.pathname, "/lectum_editorial_test");
  let db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
  assert.equal(await db.admin.count({ where: { email: EDITORIAL_EMAIL } }), 0);
  assert.equal(await db.user.count({ where: { email: EDITORIAL_EMAIL } }), 0);
  const suffix = randomUUID();
  const admin = await db.admin.create({
    data: { email: EDITORIAL_EMAIL, name: "Isolated test", confirmed: true },
  });
  const other = await db.admin.create({
    data: { email: `${suffix}@example.invalid`, name: "Other", confirmed: true },
  });
  const community = await db.community.create({
    data: { name: "Isolated test", slug: `editorial-test-${suffix}` },
  });
  try {
    let repo = new EditorialRepository(db);
    const now = new Date();
    const due = new Date(now.getTime() + 3600000);
    const make = (id: string): EditorialSnapshot => ({
      source_id: suffix + id,
      approval: "Aprovado",
      approved_at: now.toISOString(),
      public_name: "Carla",
      avatar_url: "https://example.invalid/public/files/editorial/avatar/test.jpg",
      title: "Como cuidar da saúde mental?",
      content: "Queria entender melhor o que sinto no dia a dia.",
      community_slug: community.slug,
      scheduled_at: due.toISOString(),
      timezone: "America/Sao_Paulo",
    });
    await assert.rejects(repo.import(other.id, [make("denied")], now));
    await assert.rejects(
      repo.import(
        admin.id,
        [make("rollback"), { ...make("invalid"), community_slug: "missing-community" }],
        now,
      ),
    );
    assert.equal(await db.editorial_schedule.count(), 0);
    const { exerciseEditorialHttp } = await import("./http.integration");
    await exerciseEditorialHttp(db, admin, other, make("http-base"));
    const input = make("one");
    const [scheduled] = await repo.import(
      admin.id,
      [
        input,
        {
          ...make("two"),
          public_name: "Juliana",
          scheduled_at: new Date(due.getTime() + 3600000).toISOString(),
        },
      ],
      now,
    );
    assert.equal((await repo.import(admin.id, [input], now))[0].id, scheduled.id);
    await assert.rejects(
      repo.import(admin.id, [{ ...input, title: "Outro título ainda não aprovado" }], now),
    );
    assert.equal((await repo.publishDue(now)).length, 0);
    await db.$disconnect();
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
    repo = new EditorialRepository(db);
    const results = await Promise.all([
      repo.publishDue(due),
      new EditorialRepository(db).publishDue(due),
    ]);
    assert.equal(results.flat().length, 1);
    assert.equal(await db.community_post.count({ where: { community_id: community.id } }), 1);
    assert.equal(
      (await repo.import(admin.id, [input], new Date(due.getTime() + 1)))[0].status,
      "published",
    );
    assert.equal((await repo.publishDue(new Date(due.getTime() + 3600000))).length, 1);
    const published = await db.community_post.findMany({
      where: { community_id: community.id },
      orderBy: { createdAt: "asc" },
    });
    assert.deepEqual(
      published.map((p) => p.editorial_name),
      ["Carla", "Juliana"],
    );
    assert.equal(published[0].author_id, published[1].author_id);
    const internal = await db.user.findUniqueOrThrow({ where: { id: published[0].author_id } });
    const note = await db.notification.create({
      data: {
        user_id: internal.id,
        message_key: "novo_post",
        message_props: { post_id: published[0].id, source_type: "community_post" },
      },
    });
    try {
      const { IndexRepository } = await import(
        "@/modules/api/private/notification/index/repositories/IndexRepository"
      );
      const result = await new IndexRepository().index({ q: {}, auth: internal });
      assert.equal(result.data[0].actor?.name, "Carla");
      assert.equal(result.data[0].actor?.id, `editorial-${published[0].id}`);
    } finally {
      await db.notification.delete({ where: { id: note.id } });
      const { default: globalDb } = await import("@/infra/database/prisma");
      await globalDb.$disconnect();
    }
    assert.equal((await repo.publishDue(new Date(due.getTime() + 7200001))).length, 0);
    const [cancelled] = await repo.import(admin.id, [make("cancel")], now);
    await repo.cancel(admin.id, cancelled.source_id, cancelled.revision);
    assert.equal((await repo.publishDue(due)).length, 0);
    await assert.rejects(repo.import(admin.id, [make("cancel")], now));
    const renewedAt = new Date(Date.now() + 1000);
    const revised = {
      ...make("cancel"),
      public_name: "Juliana",
      approved_at: renewedAt.toISOString(),
      scheduled_at: new Date(due.getTime() + 600000).toISOString(),
      replaces_revision: cancelled.revision,
    };
    await repo.import(admin.id, [revised], renewedAt);
    assert.equal((await repo.publishDue(due)).length, 0);
    assert.equal((await repo.publishDue(new Date(due.getTime() + 600000))).length, 1);
    await assert.rejects(repo.cancel(admin.id, scheduled.source_id, scheduled.revision));
    const [late] = await repo.import(admin.id, [make("late")], now);
    assert.equal((await repo.publishDue(new Date(due.getTime() + 900001))).length, 0);
    assert.equal(
      (await db.editorial_schedule.findUniqueOrThrow({ where: { id: late.id } })).status,
      "blocked",
    );
    const [disabled] = await repo.import(admin.id, [make("admin-disabled")], now);
    await db.admin.update({ where: { id: admin.id }, data: { active: false } });
    assert.equal((await repo.publishDue(due)).length, 0);
    assert.equal(
      (await db.editorial_schedule.findUniqueOrThrow({ where: { id: disabled.id } })).status,
      "blocked",
    );
    await db.admin.update({ where: { id: admin.id }, data: { active: true } });
    await repo.import(admin.id, [make("block")], now);
    await db.community.update({ where: { id: community.id }, data: { active: false } });
    assert.equal((await repo.publishDue(due)).length, 0);
    assert.equal(
      (await db.editorial_schedule.findUniqueOrThrow({ where: { source_id: `${suffix}block` } }))
        .status,
      "blocked",
    );
    await db.community.update({ where: { id: community.id }, data: { active: true } });
    const proof = "a".repeat(64);
    const [guarded] = await repo.import(admin.id, [make("bridge")], now, proof);
    assert.equal(guarded.source_revision, proof);
    await assert.rejects(repo.import(admin.id, [make("bridge")], now));
    await assert.rejects(repo.publishDue(due));
    await assert.rejects(
      repo.publishDue(due, 25, async () => {
        throw new Error("offline");
      }),
    );
    assert.equal(
      (await db.editorial_schedule.findUniqueOrThrow({ where: { id: guarded.id } })).status,
      "scheduled",
    );
    assert.equal((await repo.publishDue(due, 25, async () => false)).length, 0);
    assert.equal(
      (await db.editorial_schedule.findUniqueOrThrow({ where: { id: guarded.id } })).status,
      "cancelled",
    );
    await repo.import(admin.id, [make("bridge-confirmed")], now, proof);
    const confirmed = await repo.publishDue(due, 25, async (item) => {
      assert.equal(item.source_revision, proof);
      return true;
    });
    assert.equal(confirmed.length, 1);
    assert.equal((await repo.publishDue(due, 25, async () => true)).length, 0);
    for (const public_name of ["Anonimo", " Anônimo "]) {
      const [anonymousItem] = await repo.import(
        admin.id,
        [{ ...make(`anon-${randomUUID()}`), public_name, avatar_url: "" }],
        now,
        proof,
      );
      await repo.cancel(admin.id, anonymousItem.source_id, anonymousItem.revision);
      await repo.import(
        admin.id,
        [
          {
            ...make("unused"),
            source_id: anonymousItem.source_id,
            public_name,
            avatar_url: "",
            replaces_revision: anonymousItem.revision,
          },
        ],
        now,
        proof,
      );
      const result = await repo.publishDue(due, 25, async () => true);
      assert.equal(result.length, 1);
      const anonymousPost = await db.community_post.findUniqueOrThrow({
        where: { id: result[0].postId },
      });
      assert.equal(anonymousPost.anonymous, true);
      assert.equal(anonymousPost.editorial_name, null);
      assert.equal(anonymousPost.editorial_avatar, null);
      assert.equal((await repo.publishDue(due, 25, async () => true)).length, 0);
    }
    const named = { ...make("named-no-photo"), public_name: "Bianca Mariano", avatar_url: "" };
    await repo.import(admin.id, [named], now, proof);
    const namedResult = await repo.publishDue(due, 25, async () => true);
    assert.equal(namedResult.length, 1);
    const namedPost = await db.community_post.findUniqueOrThrow({
      where: { id: namedResult[0].postId },
    });
    assert.equal(namedPost.anonymous, false);
    assert.equal(namedPost.editorial_name, "Bianca Mariano");
    assert.equal(namedPost.editorial_avatar, null);
    const { applyEditorialAuthor } = await import("./public-author");
    assert.deepEqual(
      applyEditorialAuthor(
        { id: internal.id, name: "Lectum", avatar: "internal.jpg" },
        {
          ...namedPost,
          author: { deleted: false, role: "paciente" },
        },
      ),
      { id: `editorial-${namedPost.id}`, name: "Bianca Mariano", avatar: null },
    );
    assert.equal((await repo.publishDue(due, 25, async () => true)).length, 0);
    const { exerciseEditorialEmailSuppression } = await import("./email-suppression.integration");
    await exerciseEditorialEmailSuppression(db, community.id, internal.id);
  } finally {
    await db.editorial_schedule.deleteMany({ where: { admin_id: admin.id } });
    await db.community_post.deleteMany({ where: { community_id: community.id } });
    await db.admin_activity_log.deleteMany({ where: { admin_id: admin.id } });
    await db.community.delete({ where: { id: community.id } });
    await db.user.deleteMany({ where: { email: EDITORIAL_EMAIL, provider: "internal_editorial" } });
    await db.admin.deleteMany({ where: { id: { in: [admin.id, other.id] } } });
    await db.$disconnect();
  }
});
