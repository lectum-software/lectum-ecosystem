import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { DistributionDirectoryRepository } from "./directory-repository";

test("directory consumes the persisted queue and only available owned presentation assets", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const users = Array.from({ length: 8 }, () => randomUUID());
  const assets: string[] = [];
  const repo = new DistributionDirectoryRepository(db, activationId);
  const candidates = users.map((id, index) => ({
    item: { user: { id }, video_url: "" },
    ranking: { isVerified: index !== 0 },
  }));
  try {
    for (const id of users)
      await db.user.create({
        data: {
          id,
          name: "QA directory distribution",
          email: `${id}@example.invalid`,
          role: "psicologo",
        },
      });
    for (let index = 0; index < users.length; index += 1) {
      const asset = await db.video_asset.create({
        data: {
          owner_id: users[index],
          provider_uid: randomUUID(),
          purpose: index === 4 ? "community_reply" : "profile_presentation",
          status: index === 3 ? "processing" : "ready",
          deleted: index === 5,
          mime_type: "video/mp4",
          size_bytes: 100,
          upload_expires_at: new Date(),
        },
      });
      assets.push(asset.id);
      candidates[index].item.video_url = videoAssetPlaybackReference(asset.id);
    }
    candidates[6].item.video_url = candidates[1].item.video_url;
    await db.user.update({ where: { id: users[7] }, data: { active: false } });
    assert.equal(await repo.rank(candidates), null, "No activation means no new ranking");
    await db.distribution_activation.create({
      data: {
        id: activationId,
        activated_at: new Date(Date.now() - 60_000),
        positions: { create: { professional_id: users[1], position: 0 } },
      },
    });
    const ids = async () => (await repo.rank(candidates))!.map(({ item }) => item.user.id);
    assert.deepEqual(await ids(), [users[1], users[2], users[0]]);
    const enrolled = await db.distribution_initial_position.findMany({
      where: { activation_id: activationId },
    });
    assert.deepEqual(
      enrolled.map(({ professional_id }) => professional_id).sort(),
      [users[1], users[2]].sort(),
    );
    assert.ok(enrolled.find(({ professional_id }) => professional_id === users[2])!.entered_at);
    for (let index = 0; index < 5; index += 1)
      await db.distribution_contact_result.create({
        data: {
          activation_id: activationId,
          professional_id: users[1],
          visitor_key: randomUUID(),
          first_contact_at: new Date(),
          source_contact_id: randomUUID(),
        },
      });
    assert.deepEqual(await ids(), [users[2], users[1], users[0]]);
    const filtered = await repo.rank([candidates[1]]);
    assert.deepEqual(
      filtered!.map(({ item }) => item.user.id),
      [users[1]],
      "Filter remains authoritative",
    );
    await db.video_asset.update({ where: { id: assets[2] }, data: { deleted: true } });
    assert.deepEqual(
      await ids(),
      [users[1], users[0]],
      "Moderation is revalidated on each request",
    );
    await db.distribution_initial_position.delete({
      where: { professional_id: users[1] },
    });
    assert.deepEqual(
      await ids(),
      [users[1], users[0]],
      "Eligible newcomer is enrolled without losing existing result credit",
    );
    assert.ok(
      await db.distribution_initial_position.findUnique({ where: { professional_id: users[1] } }),
    );
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
