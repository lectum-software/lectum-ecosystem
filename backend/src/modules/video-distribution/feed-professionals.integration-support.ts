import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { DistributionFeedProfessionalsRepository } from "./feed-professionals-repository";

export async function testFeedProfessionals(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionals: string[],
  communitySlug: string,
) {
  const pool = new DistributionFeedProfessionalsRepository(db, activationId);
  const [a, b] = professionals;
  await t.test(
    "server pool includes original videos and scopes community and activation",
    async () => {
      assert.deepEqual(await pool.list(), professionals);
      assert.deepEqual(await pool.list(communitySlug), professionals);
      assert.deepEqual(await pool.list("missing-community"), []);
      assert.deepEqual(
        await new DistributionFeedProfessionalsRepository(db, randomUUID()).list(),
        [],
      );
      assert.deepEqual(await pool.page({ limit: 1 }), {
        professionalIds: [a],
        nextAfterPosition: 0,
      });
      assert.deepEqual(await pool.page({ limit: 1, afterPosition: 0 }), {
        professionalIds: [b],
        nextAfterPosition: null,
      });
    },
  );
  await t.test("an unavailable first page does not hide later eligible professionals", async () => {
    await db.video_asset.updateMany({ where: { owner_id: a }, data: { status: "processing" } });
    try {
      assert.deepEqual(await pool.page({ limit: 1 }), {
        professionalIds: [],
        nextAfterPosition: 0,
      });
      assert.deepEqual(await pool.page({ limit: 1, afterPosition: 0 }), {
        professionalIds: [b],
        nextAfterPosition: null,
      });
      assert.deepEqual(await pool.list(), [b]);
    } finally {
      await db.video_asset.updateMany({ where: { owner_id: a }, data: { status: "ready" } });
    }
  });
  await t.test("account, entitlement and community availability are rechecked", async () => {
    await db.user.update({ where: { id: a }, data: { active: false } });
    try {
      assert.deepEqual(await pool.list(), [b]);
    } finally {
      await db.user.update({ where: { id: a }, data: { active: true } });
    }
    await db.psychologist_profile.updateMany({
      where: { user_id: a },
      data: { crp_status: "rejeitado" },
    });
    try {
      assert.deepEqual(await pool.list(), [b]);
    } finally {
      await db.psychologist_profile.updateMany({
        where: { user_id: a },
        data: { crp_status: "aprovado" },
      });
    }
    await db.community.update({ where: { slug: communitySlug }, data: { active: false } });
    try {
      assert.deepEqual(await pool.list(), []);
    } finally {
      await db.community.update({ where: { slug: communitySlug }, data: { active: true } });
    }
  });
  await t.test(
    "responses alone qualify, but unavailable or hidden parent chains do not",
    async () => {
      const parentId = randomUUID();
      const replyId = randomUUID();
      const assetId = randomUUID();
      await db.post_reply.create({
        data: { id: parentId, post_id: `${a}-0`, author_id: a, content: "QA" },
      });
      await db.video_asset.create({
        data: {
          id: assetId,
          owner_id: b,
          purpose: "community_reply",
          context_id: `${a}-0`,
          status: "ready",
          provider_uid: randomUUID(),
          mime_type: "video/mp4",
          size_bytes: 100,
          duration_seconds: 30,
          upload_expires_at: new Date(),
        },
      });
      await db.post_reply.create({
        data: {
          id: replyId,
          post_id: `${a}-0`,
          author_id: b,
          parent_reply_id: parentId,
          content: "QA",
          media_type: "video",
          media_url: videoAssetPlaybackReference(assetId),
        },
      });
      await db.community_post.updateMany({ where: { author_id: b }, data: { deleted: true } });
      try {
        assert.deepEqual(await pool.list(communitySlug), professionals);
        await db.post_reply.update({ where: { id: parentId }, data: { deleted: true } });
        assert.deepEqual(await pool.list(communitySlug), [a]);
        await db.post_reply.update({ where: { id: parentId }, data: { deleted: false } });
        await db.video_asset.update({ where: { id: assetId }, data: { status: "processing" } });
        assert.deepEqual(await pool.list(communitySlug), [a]);
      } finally {
        await db.community_post.updateMany({ where: { author_id: b }, data: { deleted: false } });
        await db.post_reply.deleteMany({ where: { id: { in: [replyId, parentId] } } });
        await db.video_asset.delete({ where: { id: assetId } });
      }
    },
  );
  await t.test(
    "old videos stay eligible without re-enrollment or changes to queue positions",
    async () => {
      const posts = await db.community_post.findMany({
        where: { author_id: a },
        select: { id: true, createdAt: true },
      });
      const positions = await db.distribution_initial_position.findMany({
        where: { activation_id: activationId },
        orderBy: { position: "asc" },
      });
      await db.community_post.updateMany({
        where: { author_id: a },
        data: { createdAt: new Date("2020-01-01T00:00:00Z") },
      });
      try {
        assert.deepEqual(await pool.list(), professionals);
        assert.deepEqual(
          await db.distribution_initial_position.findMany({
            where: { activation_id: activationId },
            orderBy: { position: "asc" },
          }),
          positions,
        );
      } finally {
        for (const post of posts)
          await db.community_post.update({
            where: { id: post.id },
            data: { createdAt: post.createdAt },
          });
      }
    },
  );
  await t.test("empty video catalog pages do not hide a later available video", async () => {
    const post = await db.community_post.findUniqueOrThrow({
      where: { id: `${a}-0` },
      select: { community_id: true },
    });
    const ids = Array.from({ length: 51 }, (_, index) => `${a}-!unavailable-${index}`);
    await db.community_post.createMany({
      data: ids.map((id) => ({
        id,
        author_id: a,
        community_id: post.community_id,
        title: "QA",
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(randomUUID()),
      })),
    });
    try {
      assert.deepEqual(await pool.list(communitySlug), professionals);
    } finally {
      await db.community_post.deleteMany({ where: { id: { in: ids } } });
    }
  });
  await t.test(
    "invalid page bounds are rejected rather than silently truncating the pool",
    async () => {
      for (const limit of [0, -1, 101, 0.5, Number.NaN])
        await assert.rejects(pool.page({ limit }), /invalid_feed_professionals_page/);
      for (const afterPosition of [-1, 0.5, Number.NaN])
        await assert.rejects(pool.page({ afterPosition }), /invalid_feed_professionals_page/);
      await assert.rejects(pool.page({ communitySlug: "" }), /invalid_feed_professionals_page/);
    },
  );
}
