import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import {
  postVideoDeliveryRoutes,
  postVideoDeliverySchema,
} from "@/modules/api/private/posts/video-delivery";
import { exposureContextKey } from "./exposure-context";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { DistributionVideoMemory } from "./video-memory-repository";

test("post delivery accepts resource selectors, never authored exposure metadata", () => {
  const data = {
    postId: randomUUID(),
    replyId: null,
    mediaId: null,
    visitor_id: randomUUID(),
    session_id: randomUUID(),
    measurement_allowed: true,
  };
  assert.equal(postVideoDeliverySchema.safeParse(data).success, true);
  for (const extra of [
    { exposureId: randomUUID() },
    { professionalId: randomUUID() },
    { mediaUrl: "https://example.invalid/video" },
    { qualified: true },
    { surface: "home" },
    { replyId: randomUUID(), mediaId: randomUUID() },
  ])
    assert.equal(postVideoDeliverySchema.safeParse({ ...data, ...extra }).success, false);
});

test("post and reply HTTP delivery records real memory only after playback", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const professionalId = randomUUID(),
    patientId = randomUUID(),
    communityId = randomUUID();
  const planId = randomUUID(),
    activationId = randomUUID(),
    visitorId = randomUUID(),
    sessionId = randomUUID();
  const slug = `qa-${communityId}`;
  const flags = ["VIDEO_DISTRIBUTION_EXPOSURES_ENABLED", "VIDEO_DISTRIBUTION_RESULTS_ENABLED"];
  const previous = flags.map((key) => process.env[key]);
  const app = express();
  app.use(express.json());
  app.use("/delivery", postVideoDeliveryRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/delivery`;
  const deliver = (resource: object, extra = {}, headers = {}) =>
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        visitor_id: visitorId,
        session_id: sessionId,
        measurement_allowed: true,
        replyId: null,
        mediaId: null,
        ...resource,
        ...extra,
      }),
      signal: AbortSignal.timeout(15000),
    });
  const count = () =>
    db.distribution_video_exposure.count({ where: { activation_id: activationId } });
  try {
    for (const flag of flags) process.env[flag] = "true";
    await db.subscription_plan.create({ data: { id: planId, slug: `qa-${planId}`, name: "QA" } });
    await db.community.create({ data: { id: communityId, slug, name: "QA delivery" } });
    await db.user.create({
      data: { id: patientId, name: "QA", role: "paciente", email: `${patientId}@example.invalid` },
    });
    await db.user.create({
      data: {
        id: professionalId,
        name: "QA",
        role: "psicologo",
        email: `${professionalId}@example.invalid`,
        psychologist_profile: {
          create: {
            published: true,
            crp_status: "aprovado",
            subscriptions: { create: { plan_id: planId, status: "ativa" } },
          },
        },
      },
    });
    const asset = (purpose: string, context: string) =>
      db.video_asset.create({
        data: {
          owner_id: professionalId,
          purpose,
          context_id: context,
          status: "ready",
          provider_uid: randomUUID(),
          mime_type: "video/mp4",
          size_bytes: 100,
          duration_seconds: 120,
          upload_expires_at: new Date(),
        },
      });
    const originalAsset = await asset("community_post", slug);
    const original = await db.community_post.create({
      data: {
        author_id: professionalId,
        community_id: communityId,
        title: "QA",
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(originalAsset.id),
      },
    });
    const patientPost = await db.community_post.create({
      data: {
        author_id: patientId,
        community_id: communityId,
        title: "QA",
        content: "QA",
      },
    });
    const replyAsset = await asset("community_reply", patientPost.id);
    const reply = await db.post_reply.create({
      data: {
        author_id: professionalId,
        post_id: patientPost.id,
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(replyAsset.id),
      },
    });
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: new Date(Date.now() - 1000) },
    });
    await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });
    const originalResource = { postId: original.id };
    const replyResource = { postId: patientPost.id, replyId: reply.id };
    await t.test(
      "flags, denial, invalid identity and selectors never create exposure",
      async () => {
        for (const flag of flags) {
          process.env[flag] = "false";
          assert.equal((await deliver(originalResource)).status, 204);
          process.env[flag] = "true";
        }
        for (const extra of [{ measurement_allowed: false }, { session_id: randomUUID() }])
          assert.deepEqual(await (await deliver(originalResource, extra)).json(), {
            status: "unavailable",
          });
        assert.deepEqual(
          await (
            await deliver(originalResource, {}, { Authorization: "Bearer invalid-qa" })
          ).json(),
          { status: "unavailable" },
        );
        assert.equal((await deliver(originalResource, { exposureId: randomUUID() })).status, 400);
        assert.deepEqual(await (await deliver({ postId: original.id, replyId: reply.id })).json(), {
          status: "unavailable",
        });
        assert.deepEqual(await (await deliver({ postId: patientPost.id })).json(), {
          status: "unavailable",
        });
        assert.equal(await count(), 0);
      },
    );
    const delivered: {
      exposureId: string;
      postId: string;
      replyId: string | null;
      mediaId: string | null;
      mediaUrl: string;
      professionalId: string;
    }[] = [];
    await t.test(
      "server binds both resources and opening is not a qualified impression",
      async () => {
        for (const resource of [originalResource, replyResource]) {
          const response = await deliver(resource);
          assert.equal(response.status, 200);
          assert.equal(response.headers.get("cache-control"), "no-store");
          const data = (await response.json()) as (typeof delivered)[number] & { status: string };
          assert.equal(data.status, "ready");
          assert.equal(data.postId, resource.postId);
          assert.equal(data.professionalId, professionalId);
          assert.equal(data.mediaUrl, "replyId" in resource ? reply.media_url : original.media_url);
          delivered.push(data);
          const row = await db.distribution_video_exposure.findUniqueOrThrow({
            where: { id: data.exposureId },
          });
          assert.equal(row.context_key, exposureContextKey("post", slug));
          assert.equal(row.qualified, false);
          assert.equal(row.duration_ms, 120000);
        }
        assert.equal(
          await db.distribution_video_memory.count({ where: { activation_id: activationId } }),
          0,
        );
      },
    );
    await t.test("qualified post and reply playback becomes shared durable memory", async () => {
      const viewer = { userId: null, visitorKey: visitorId, measurementAllowed: true };
      // Advance the injectable collector clock, not the production clock or issued timestamp.
      const tracking = new DistributionExposureTracking(
        db,
        activationId,
        async () => true,
        () => new Date(Date.now() + 10000),
      );
      for (const delivery of delivered) {
        assert.equal(
          await tracking.heartbeat(viewer, {
            exposureId: delivery.exposureId,
            intervals: [
              {
                startMs: 0,
                endMs: 6000,
                visibleFraction: 0.8,
                playing: true,
                buffering: false,
                documentVisible: true,
                mediaStartMs: 0,
                mediaEndMs: 6000,
                playbackRate: 1,
              },
            ],
          }),
          "updated",
        );
        const row = await db.distribution_video_exposure.findUniqueOrThrow({
          where: { id: delivery.exposureId },
        });
        const memory = await new DistributionVideoMemory(db, activationId).read(viewer, [
          row.video_key,
        ]);
        assert.ok(memory.seenVideoKeys.has(row.video_key));
      }
      assert.equal(
        await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
        0,
      );
    });
    await t.test(
      "unavailable media and inactive community are rejected on delivery and reuse",
      async () => {
        await db.video_asset.update({
          where: { id: replyAsset.id },
          data: { status: "processing" },
        });
        assert.deepEqual(await (await deliver(replyResource)).json(), { status: "unavailable" });
        await db.community.update({ where: { id: communityId }, data: { active: false } });
        assert.deepEqual(await (await deliver(originalResource)).json(), { status: "unavailable" });
        assert.equal(
          await new DistributionExposureTracking(db, activationId).currentExposure(
            { userId: null, visitorKey: visitorId, measurementAllowed: true },
            delivered[0].exposureId,
          ),
          null,
        );
        assert.equal(await count(), 2);
      },
    );
  } finally {
    flags.forEach((flag, index) => {
      if (previous[index] === undefined) delete process.env[flag];
      else process.env[flag] = previous[index];
    });
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
    await db.post_reply.deleteMany({ where: { post: { community_id: communityId } } });
    await db.community_post.deleteMany({ where: { community_id: communityId } });
    await db.video_asset.deleteMany({ where: { owner_id: professionalId } });
    await db.community.deleteMany({ where: { id: communityId } });
    await db.user.deleteMany({ where: { id: { in: [professionalId, patientId] } } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
