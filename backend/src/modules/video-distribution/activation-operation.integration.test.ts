import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { DistributionActivationInventory } from "./activation-inventory";
import { runActivationOperation } from "./activation-operation";

test("activation inventory crosses empty pages and initializes once from available surfaces", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activation = randomUUID();
  const prefix = randomUUID();
  const users = Array.from({ length: 105 }, (_, i) => `${prefix}-${String(i).padStart(3, "0")}`);
  const profiles: string[] = [];
  const plan = randomUUID();
  const community = randomUUID();
  const slug = `qa-${community}`;
  const inventory = new DistributionActivationInventory(db);
  const asset = (owner: number, purpose: string, context: string, status = "ready") =>
    db.video_asset.create({
      data: {
        owner_id: users[owner],
        purpose,
        context_id: context,
        status,
        provider_uid: randomUUID(),
        mime_type: "video/mp4",
        size_bytes: 100,
        upload_expires_at: new Date(),
      },
    });
  try {
    await db.subscription_plan.create({
      data: { id: plan, slug: `qa-${plan}`, name: "QA activation" },
    });
    await db.community.create({ data: { id: community, slug, name: "QA activation" } });
    for (const id of users) {
      const user = await db.user.create({
        data: {
          id,
          name: "QA activation",
          email: `${id}@example.invalid`,
          role: "psicologo",
          psychologist_profile: {
            create: {
              published: true,
              crp_status: "aprovado",
              subscriptions: { create: { plan_id: plan, status: "ativa" } },
            },
          },
        },
        include: { psychologist_profile: true },
      });
      profiles.push(user.psychologist_profile!.id);
    }
    const presentation = await asset(100, "profile_presentation", profiles[100]);
    await db.psychologist_profile.update({
      where: { id: profiles[100] },
      data: { video_url: videoAssetPlaybackReference(presentation.id) },
    });
    const original = await asset(101, "community_post", slug);
    const post = await db.community_post.create({
      data: {
        author_id: users[101],
        community_id: community,
        title: "QA",
        content: "QA",
        status: "publicado",
        media_type: "video",
        media_url: videoAssetPlaybackReference(original.id),
      },
    });
    const response = await asset(102, "community_reply", post.id);
    await db.post_reply.create({
      data: {
        author_id: users[102],
        post_id: post.id,
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(response.id),
      },
    });
    const pending = await asset(104, "profile_presentation", profiles[104], "processing");
    await db.psychologist_profile.update({
      where: { id: profiles[104] },
      data: { video_url: videoAssetPlaybackReference(pending.id) },
    });
    await t.test(
      "inventory is read only and includes presentation, original and reply independently",
      async () => {
        const result = await inventory.read();
        assert.deepEqual(
          result.professionalIds.filter((id) => users.includes(id)),
          users.slice(100, 103),
        );
        assert.ok(result.inspected >= 105);
        assert.equal(
          await db.distribution_activation.findUnique({ where: { id: activation } }),
          null,
        );
        const preview = await runActivationOperation(db, { apply: false }, {}, activation);
        assert.equal(preview.status, "not_initialized");
        assert.equal("changed" in preview && preview.changed, false);
      },
    );
    await t.test(
      "gates, stale counts and newly unavailable videos prevent unsafe initialization",
      async () => {
        const result = await inventory.read();
        await assert.rejects(() =>
          runActivationOperation(
            db,
            { apply: true, expectedCount: result.professionalIds.length },
            { VIDEO_DISTRIBUTION_RESULTS_ENABLED: "true" },
            activation,
          ),
        );
        await db.video_asset.update({ where: { id: presentation.id }, data: { deleted: true } });
        await assert.rejects(() =>
          runActivationOperation(
            db,
            { apply: true, expectedCount: result.professionalIds.length },
            {},
            activation,
          ),
        );
        assert.equal(
          await db.distribution_activation.findUnique({ where: { id: activation } }),
          null,
        );
        await db.video_asset.update({ where: { id: presentation.id }, data: { deleted: false } });
      },
    );
    await t.test(
      "concurrent initialization and later retries preserve the original timestamp and order",
      async () => {
        const expectedCount = (await inventory.read()).professionalIds.length;
        await Promise.all(
          Array.from({ length: 3 }, () =>
            runActivationOperation(db, { apply: true, expectedCount }, {}, activation),
          ),
        );
        const read = () =>
          db.distribution_activation.findUniqueOrThrow({
            where: { id: activation },
            include: { positions: { orderBy: { position: "asc" } } },
          });
        const before = await read();
        assert.equal(before.positions.length, expectedCount);
        assert.equal(new Set(before.positions.map((p) => p.professional_id)).size, expectedCount);
        await db.video_asset.update({ where: { id: presentation.id }, data: { deleted: true } });
        const repeat = await runActivationOperation(
          db,
          { apply: true, expectedCount: 9999 },
          {},
          activation,
        );
        assert.equal(repeat.status, "already_initialized");
        assert.deepEqual(await read(), before);
      },
    );
  } finally {
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activation } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.post_reply.deleteMany({ where: { author_id: { in: users } } });
    await db.community_post.deleteMany({ where: { community_id: community } });
    await db.video_asset.deleteMany({ where: { owner_id: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.community.deleteMany({ where: { id: community } });
    await db.subscription_plan.deleteMany({ where: { id: plan } });
    await db.$disconnect();
  }
});
