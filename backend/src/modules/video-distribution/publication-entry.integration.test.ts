import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import {
  type DistributionPublication,
  DistributionPublicationEntryRepository,
} from "./publication-entry-repository";

test("publication entry validates independent surfaces and retries missed publications", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const users = Array.from({ length: 5 }, () => randomUUID()).sort();
  const profiles: string[] = [];
  const planId = randomUUID();
  const communityId = randomUUID();
  const slug = `qa-${communityId}`;
  const repo = new DistributionPublicationEntryRepository(db, activationId);
  const asset = async (owner: number, purpose: string, context: string, status = "ready") =>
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
  const position = (index: number) =>
    db.distribution_initial_position.findUnique({ where: { professional_id: users[index] } });
  try {
    await db.subscription_plan.create({ data: { id: planId, slug: `qa-${planId}`, name: "QA" } });
    await db.community.create({ data: { id: communityId, slug, name: "QA entry" } });
    for (const id of users) {
      const user = await db.user.create({
        data: {
          id,
          name: "QA entry",
          role: "psicologo",
          email: `${id}@example.invalid`,
          psychologist_profile: {
            create: {
              published: true,
              crp_status: "aprovado",
              subscriptions: { create: { plan_id: planId, status: "ativa" } },
            },
          },
        },
        include: { psychologist_profile: true },
      });
      profiles.push(user.psychologist_profile!.id);
    }
    const presentation = await asset(0, "profile_presentation", profiles[0], "processing");
    await db.psychologist_profile.update({
      where: { id: profiles[0] },
      data: { video_url: videoAssetPlaybackReference(presentation.id) },
    });
    assert.equal(await repo.enroll({ kind: "presentation", id: users[0] }), 0);
    assert.equal(await repo.reconcile(), null, "Missing activation is never created");
    assert.equal(await position(0), null);
    await db.distribution_activation.create({ data: { id: activationId } });
    assert.equal(
      await repo.enroll({ kind: "presentation", id: users[0] }),
      0,
      "Processing is not publication",
    );
    await db.video_asset.update({
      where: { id: presentation.id },
      data: { status: "ready", context_id: profiles[1] },
    });
    assert.equal(
      await repo.enroll({ kind: "presentation", id: users[0] }),
      0,
      "Wrong context rejected",
    );
    await db.video_asset.update({
      where: { id: presentation.id },
      data: { context_id: profiles[0] },
    });
    assert.equal(await repo.enroll({ kind: "presentation", id: users[0] }), 1);
    const saved = await position(0);
    assert.equal(await repo.enroll({ kind: "presentation", id: users[0] }), 0);
    assert.deepEqual(await position(0), saved);

    const originalAsset = await asset(1, "community_post", slug);
    const post = await db.community_post.create({
      data: {
        author_id: users[1],
        community_id: communityId,
        title: "QA",
        content: "QA",
        status: "bloqueado",
        media_type: "video",
        media_url: videoAssetPlaybackReference(originalAsset.id),
      },
    });
    assert.equal(await repo.enroll({ kind: "post", id: post.id }), 0);
    await db.community_post.update({ where: { id: post.id }, data: { status: "publicado" } });
    await db.community.update({ where: { id: communityId }, data: { active: false } });
    assert.equal(await repo.enroll({ kind: "post", id: post.id }), 0);
    await db.community.update({ where: { id: communityId }, data: { active: true } });
    await db.video_asset.update({
      where: { id: originalAsset.id },
      data: { purpose: "community_reply" },
    });
    assert.equal(await repo.enroll({ kind: "post", id: post.id }), 0, "Wrong purpose rejected");
    await db.video_asset.update({
      where: { id: originalAsset.id },
      data: { purpose: "community_post", deleted: true },
    });
    assert.equal(await repo.enroll({ kind: "post", id: post.id }), 0, "Removed video rejected");
    await db.video_asset.update({ where: { id: originalAsset.id }, data: { deleted: false } });
    assert.equal(
      await repo.enroll({ kind: "post", id: post.id }),
      1,
      "Original post needs no presentation",
    );

    const parent = await db.post_reply.create({
      data: { author_id: users[1], post_id: post.id, content: "QA", deleted: true },
    });
    const replyAsset = await asset(2, "community_reply", post.id);
    const reply = await db.post_reply.create({
      data: {
        author_id: users[2],
        post_id: post.id,
        parent_reply_id: parent.id,
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(replyAsset.id),
      },
    });
    assert.equal(
      await repo.enroll({ kind: "reply", id: reply.id }),
      0,
      "Deleted ancestor prevents entry",
    );
    await db.post_reply.update({ where: { id: parent.id }, data: { deleted: false } });
    await db.video_asset.update({ where: { id: replyAsset.id }, data: { owner_id: users[1] } });
    assert.equal(await repo.enroll({ kind: "reply", id: reply.id }), 0, "Foreign asset rejected");
    await db.video_asset.update({ where: { id: replyAsset.id }, data: { owner_id: users[2] } });
    assert.equal(
      await repo.enroll({ kind: "reply", id: reply.id }),
      1,
      "Nested reply needs no presentation",
    );

    const late = await asset(4, "profile_presentation", profiles[4]);
    assert.equal(
      await repo.enroll({ kind: "presentation", id: users[4] }),
      0,
      "Unattached ready upload rejected",
    );
    await db.psychologist_profile.update({
      where: { id: profiles[4] },
      data: { video_url: videoAssetPlaybackReference(late.id), crp_status: "rejeitado" },
    });
    assert.equal(
      await repo.enroll({ kind: "presentation", id: users[4] }),
      0,
      "Verification is current",
    );
    await db.psychologist_profile.update({
      where: { id: profiles[4] },
      data: { crp_status: "aprovado" },
    });
    await db.distribution_initial_position.deleteMany({
      where: { activation_id: activationId, professional_id: { in: [users[1], users[2]] } },
    });
    let cursor: string | null = null;
    class OneFailedAccount extends DistributionPublicationEntryRepository {
      override async enroll(publication: DistributionPublication) {
        if (publication.kind === "presentation" && publication.id === users[3])
          throw new Error("simulated_local_database_failure");
        return super.enroll(publication);
      }
    }
    const recovering = new OneFailedAccount(db, activationId);
    do {
      cursor = await recovering.reconcile(cursor, 1);
    } while (cursor);
    assert.ok(await position(4), "Missed publication recovered without opening directory");
    assert.ok(await position(1), "Missed original post recovered");
    assert.ok(await position(2), "Missed nested reply recovered");
    assert.equal(await position(3), null, "No-video account does not enter or starve scan");
    assert.deepEqual(await position(0), saved, "Reconciliation does not reset existing entry");
  } finally {
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.community.deleteMany({ where: { id: communityId } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
