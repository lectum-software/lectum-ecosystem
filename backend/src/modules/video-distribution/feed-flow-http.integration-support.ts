import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import express from "express";
import { z } from "zod";
import type { PrismaClient } from "@/external/generated/prisma/client";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import { distributionFeedFlowRoutes } from "@/modules/api/private/community/feed-flow";
import { DistributionExposureRepository } from "./exposure-repository";
import { exposureVideoKey } from "./exposure-video-identity";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { DistributionProfileEntries } from "./profile-entry-service";

const deliverySchema = z
  .object({
    status: z.literal("ready"),
    stateId: z.string().uuid(),
    revision: z.number().int(),
    videos: z.array(
      z
        .object({
          exposureId: z.string().uuid(),
          batchNumber: z.number().int().positive().optional(),
          professionalId: z.string(),
          postId: z.string(),
          replyId: z.string().nullable(),
          mediaId: z.string().nullable(),
          kind: z.enum(["original", "response"]),
          post: z
            .object({ id: z.string(), distribution_exposure_id: z.string().optional() })
            .passthrough(),
        })
        .strict(),
    ),
  })
  .strict();

const memoryDeliverySchema = deliverySchema.extend({
  status: z.enum(["ready", "exhausted"]),
  changes: z
    .array(
      z.discriminatedUnion("type", [
        z
          .object({
            type: z.literal("retireVideo"),
            exposureId: z.string().uuid(),
            reason: z.literal("recent_memory"),
          })
          .strict(),
        z.object({ type: z.literal("contactedPro"), professionalId: z.string().min(1) }).strict(),
      ]),
    )
    .max(5)
    .optional(),
});

export async function testFeedFlowHttp(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  communitySlug: string,
) {
  const visitorId = randomUUID();
  const otherVisitor = randomUUID();
  const sessionId = randomUUID();
  const viewer = { userId: null, visitorKey: visitorId, measurementAllowed: true };
  const profiles = new DistributionProfileEntries(db, activationId);
  const flags = [
    "VIDEO_DISTRIBUTION_FEED_ENABLED",
    "VIDEO_DISTRIBUTION_EXPOSURES_ENABLED",
    "VIDEO_DISTRIBUTION_RESULTS_ENABLED",
  ];
  const oldFlags = flags.map((key) => process.env[key]);
  const app = express();
  app.use(express.json());
  app.use(
    "/community/feed/distribution",
    optionalAuth,
    distributionFeedFlowRoutes(db, activationId),
  );
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = async (data: unknown, headers = {}) => {
    const response = await fetch(`${origin}/community/feed/distribution`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(15_000),
    });
    assert.equal(response.headers.get("cache-control"), "no-store");
    return {
      status: response.status,
      body: response.status === 204 ? null : await response.json(),
    };
  };
  const readyRequest = async (data: unknown) => {
    const response = await request(data);
    assert.equal(response.status, 200);
    return { ...response, body: deliverySchema.parse(response.body) };
  };
  const body = (stateId = randomUUID()) => ({
    action: "start",
    stateId,
    visitor_id: visitorId,
    session_id: sessionId,
    measurement_allowed: true,
    context: { surface: "home" },
  });
  const count = () => db.distribution_feed_state.count({ where: { activation_id: activationId } });
  try {
    for (const flag of flags) process.env[flag] = "true";
    await db.visitor_session.createMany({
      data: [visitorId, otherVisitor].map((visitor_id) => ({ visitor_id, session_id: sessionId })),
    });
    await t.test("flow transport is inert unless all three flags are enabled", async () => {
      const before = await count();
      for (const flag of flags) {
        delete process.env[flag];
        assert.deepEqual(await request(body()), { status: 204, body: null });
        process.env[flag] = "true";
      }
      assert.equal(await count(), before);
    });
    await t.test("flow rejects client selection, counters and malformed contexts", async () => {
      const before = await count();
      for (const extra of [
        { professionalIds: [] },
        { hiddenProfessionalIds: [12] },
        { hiddenCommunityIds: Array(501).fill("theme") },
        { preferredCommunitySlugs: ["injected"] },
        { members: [] },
        { batchNumber: 3 },
        { revision: 0 },
        { stateId: "not-a-uuid" },
        { previousStateId: "not-a-uuid" },
        { action: "resume", previousStateId: randomUUID() },
        { context: { surface: "home", communitySlug } },
        { action: "advance", revision: -1 },
        { action: "advance" },
      ])
        assert.equal((await request({ ...body(), ...extra })).status, 400);
      assert.equal(await count(), before);
    });
    await t.test(
      "start accepts a predecessor without exposing or trusting its private progress",
      async () => {
        const source = body();
        const first = await readyRequest(source);
        await profiles.record(viewer, {
          exposureId: first.body.videos[0].exposureId,
          eventId: randomUUID(),
        });
        const data = { ...body(), previousStateId: source.stateId };
        const next = await readyRequest(data);
        assert.equal(next.body.stateId, data.stateId);
        assert.notEqual(next.body.videos[0].exposureId, first.body.videos[0].exposureId);
        assert.equal(next.body.videos[0].professionalId, first.body.videos[0].professionalId);
        assert.equal("previousStateId" in next.body, false);
        assert.deepEqual(await readyRequest(data), next);
        assert.equal((await request({ ...data, previousStateId: data.stateId })).status, 400);
        assert.equal((await request({ ...data, interestedBatches: 9 })).status, 400);
      },
    );
    await t.test("flow requires consent, existing session and an available community", async () => {
      const before = await count();
      for (const extra of [
        { measurement_allowed: false },
        { session_id: randomUUID() },
        { context: { surface: "community", communitySlug: "missing-community" } },
      ])
        assert.deepEqual(await request({ ...body(), ...extra }), {
          status: 200,
          body: { status: "unavailable" },
        });
      assert.equal((await request(body(), { Authorization: "invalid" })).status, 200);
      assert.equal(await count(), before);
    });
    await t.test(
      "guest exclusions filter resume without changing another visitor or the queue",
      async () => {
        const data = body();
        const first = await readyRequest(data);
        const professionalId = first.body.videos[0].professionalId;
        const resumed = await readyRequest({
          ...data,
          action: "resume",
          hiddenProfessionalIds: [professionalId],
        });
        assert.ok(resumed.body.videos.every((video) => video.professionalId !== professionalId));
        assert.equal(resumed.body.revision, first.body.revision);
        assert.equal((await readyRequest({ ...data, action: "resume" })).body.videos.length, 2);
        const community = await db.community.findUniqueOrThrow({ where: { slug: communitySlug } });
        const excluded = await request({
          ...data,
          action: "resume",
          hiddenCommunityIds: [community.id],
        });
        assert.equal(excluded.status, 200);
        assert.deepEqual(excluded.body, {
          status: "exhausted",
          stateId: data.stateId,
          revision: first.body.revision,
          videos: [],
        });
        const direct = await readyRequest({
          ...body(),
          context: { surface: "community", communitySlug },
          hiddenCommunityIds: [community.id],
        });
        assert.equal(direct.body.videos.length, 2);
        const other = await readyRequest({ ...body(), visitor_id: otherVisitor });
        assert.equal(other.body.videos.length, 2);
      },
    );
    await t.test(
      "start retries and resume reuse exact deliveries without exposing internal state",
      async () => {
        const data = body();
        const first = await readyRequest(data);
        assert.equal(first.body.status, "ready");
        assert.equal(first.body.stateId, data.stateId);
        assert.equal(first.body.videos.length, 2);
        assert.deepEqual(Object.keys(first.body).sort(), [
          "revision",
          "stateId",
          "status",
          "videos",
        ]);
        for (const video of first.body.videos)
          assert.deepEqual(Object.keys(video).sort(), [
            "batchNumber",
            "exposureId",
            "kind",
            "mediaId",
            "post",
            "postId",
            "professionalId",
            "replyId",
          ]);
        for (const video of first.body.videos) {
          assert.equal(video.batchNumber, 1);
          assert.equal(video.post.id, video.postId);
          assert.equal(video.post.distribution_exposure_id, video.exposureId);
          assert.equal("email" in video.post, false);
          assert.equal("candidate" in video.post, false);
        }
        const before = await db.distribution_video_exposure.count({
          where: { activation_id: activationId },
        });
        assert.deepEqual(await request(data), first);
        assert.deepEqual(await request({ ...data, action: "resume" }), first);
        assert.equal(
          await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
          before,
        );
        assert.deepEqual(await request({ ...data, action: "advance", revision: 0 }), {
          status: 200,
          body: { status: "pending" },
        });
      },
    );
    await t.test(
      "concurrent starts create one snapshot and return the winning deliveries",
      async () => {
        const data = body();
        const before = await count();
        const [a, b] = await Promise.all([readyRequest(data), readyRequest(data)]);
        assert.equal(a.body.status, "ready");
        assert.deepEqual(a, b);
        assert.equal(await count(), before + 1);
        assert.equal(
          await db.distribution_feed_delivery.count({ where: { state_id: data.stateId } }),
          2,
        );
      },
    );
    await t.test(
      "foreign owners and contexts cannot reuse or overwrite a start identifier",
      async () => {
        const data = body();
        const first = await request(data);
        for (const extra of [
          { visitor_id: otherVisitor },
          { context: { surface: "community", communitySlug } },
        ]) {
          for (const action of ["start", "resume"])
            assert.deepEqual(await request({ ...data, ...extra, action }), {
              status: 200,
              body: { status: "disabled" },
            });
        }
        assert.deepEqual(await request({ ...data, action: "resume" }), first);
        const community = await readyRequest({
          ...body(),
          context: { surface: "community", communitySlug },
        });
        assert.equal(community.body.status, "ready");
      },
    );
    await t.test(
      "legacy batch numbers remain unknown even after observation revisions",
      async () => {
        const data = body();
        const first = await readyRequest(data);
        await db.distribution_feed_state.update({
          where: { id: first.body.stateId },
          data: { batch_number: null, revision: 99 },
        });
        const resumed = await readyRequest({ ...data, action: "resume" });
        assert.equal(resumed.body.revision, 99);
        assert.ok(resumed.body.videos.every((video) => !("batchNumber" in video)));
      },
    );
    await t.test(
      "advance uses persisted interest and rejects stale revisions without resetting on retry",
      async () => {
        const data = body();
        const first = await readyRequest(data);
        for (const video of first.body.videos)
          assert.equal(
            await profiles.record(viewer, { exposureId: video.exposureId, eventId: randomUUID() }),
            true,
          );
        const results = await Promise.all([
          request({ ...data, action: "advance", revision: 0 }),
          request({ ...data, action: "advance", revision: 0 }),
        ]);
        const winner = results.find((result) => result.status === 200);
        assert.ok(winner);
        const ready = { ...winner, body: deliverySchema.parse(winner.body) };
        assert.equal(ready.body.status, "ready");
        assert.equal(ready.body.revision, 1);
        assert.ok(ready.body.videos.every((video) => video.batchNumber === 2));
        assert.equal(results.filter((result) => result.status === 409).length, 1);
        assert.deepEqual(
          ready.body.videos.map((v: { professionalId: string }) => v.professionalId),
          first.body.videos.map((v: { professionalId: string }) => v.professionalId),
        );
        const oldIds = new Set(first.body.videos.map((v: { exposureId: string }) => v.exposureId));
        assert.ok(
          ready.body.videos.every((v: { exposureId: string }) => !oldIds.has(v.exposureId)),
        );
        assert.deepEqual(await request(data), ready);
        assert.deepEqual(await request({ ...data, action: "advance", revision: 0 }), {
          status: 409,
          body: { status: "conflict" },
        });
      },
    );
    await t.test(
      "return after WhatsApp keeps other professionals and does not reset progress",
      async () => {
        const data = body();
        const first = await readyRequest(data);
        const [contacted, retained] = first.body.videos;
        await db.contact_request.create({
          data: {
            psychologist_id: contacted.professionalId,
            visitor_key: visitorId,
            distribution_confirmed: true,
          },
        });
        assert.equal(
          await profiles.record(viewer, { exposureId: retained.exposureId, eventId: randomUUID() }),
          true,
        );
        const resumed = await readyRequest({ ...data, action: "resume" });
        assert.deepEqual(resumed.body.videos, [retained]);
        assert.equal(resumed.body.revision, 0);
        const next = await readyRequest({ ...data, action: "advance", revision: 0 });
        assert.equal(next.body.status, "ready");
        assert.equal(next.body.videos.length, 1);
        assert.equal(next.body.videos[0].professionalId, retained.professionalId);
        assert.notEqual(next.body.videos[0].exposureId, retained.exposureId);
      },
    );
    await t.test(
      "TASK489 HTTP negotiates retirement while legacy resume retains the delivery",
      async () => {
        const validatedRequest = async (data: unknown) => {
          const response = await request(data);
          assert.equal(response.status, 200);
          return { ...response, body: memoryDeliverySchema.parse(response.body) };
        };
        const data = { ...body(), visitor_id: otherVisitor, loadedVideoMemory: "v1" };
        const otherViewer = { ...viewer, visitorKey: otherVisitor };
        const first = await validatedRequest(data);
        assert.equal(first.status, 200);
        assert.equal(first.body.status, "ready");
        assert.deepEqual(first.body.changes, []);
        const state = await new DistributionFeedStateRepository(db, activationId).read(
          otherViewer,
          { surface: "home", communitySlug: null },
          data.stateId,
        );
        assert.ok(state);
        const issuedAt = new Date();
        const measurements = new DistributionExposureRepository(
          db,
          activationId,
          async () => true,
          () => new Date(issuedAt.getTime() + 6000),
        );
        for (const member of state.members) {
          await measurements.record(
            otherViewer,
            {
              id: randomUUID(),
              professionalId: member.professionalId,
              videoKey: exposureVideoKey(member.candidate),
              contextKey: "community:reels:http-loaded",
              issuedAt,
              durationMs: 30000,
            },
            [
              {
                startMs: 0,
                endMs: 5000,
                mediaStartMs: 0,
                mediaEndMs: 5000,
                playbackRate: 1,
                visibleFraction: 0.8,
                playing: true,
                buffering: false,
                documentVisible: true,
              },
            ],
          );
        }
        const resumed = await validatedRequest({ ...data, action: "resume" });
        assert.equal(resumed.status, 200);
        assert.equal(resumed.body.status, "exhausted");
        assert.deepEqual(resumed.body.videos, []);
        assert.deepEqual(
          resumed.body.changes,
          state.members.map((member) => ({
            type: "retireVideo",
            exposureId: member.exposureId,
            reason: "recent_memory",
          })),
        );
        const { loadedVideoMemory: _capability, ...old } = data;
        const legacyResume = await validatedRequest({ ...old, action: "resume" });
        assert.equal(legacyResume.body.changes, undefined);
        assert.deepEqual(legacyResume.body.videos, first.body.videos);
        assert.equal(
          (await validatedRequest({ ...data, action: "advance", revision: 0 })).body.status,
          "ready",
        );
      },
    );
    await t.test("an expired identifier cannot be revived by another start", async () => {
      const data = body();
      await request(data);
      await db.distribution_feed_state.update({
        where: { id: data.stateId },
        data: { expires_at: new Date(0) },
      });
      for (const action of ["start", "resume", "advance"]) {
        assert.deepEqual(
          await request({ ...data, action, ...(action === "advance" ? { revision: 0 } : {}) }),
          { status: 200, body: { status: "disabled" } },
        );
      }
      assert.equal(
        (
          await db.distribution_feed_state.findUniqueOrThrow({ where: { id: data.stateId } })
        ).expires_at.getTime(),
        0,
      );
    });
  } finally {
    for (const [index, key] of flags.entries()) {
      if (oldFlags[index] === undefined) delete process.env[key];
      else process.env[key] = oldFlags[index];
    }
    server.close();
    await once(server, "close");
    await db.contact_request.deleteMany({ where: { visitor_key: visitorId } });
    await db.visitor_session.deleteMany({
      where: { visitor_id: { in: [visitorId, otherVisitor] } },
    });
  }
}
