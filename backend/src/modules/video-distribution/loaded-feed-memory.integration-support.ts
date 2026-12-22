import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { DistributionExposureRepository } from "./exposure-repository";
import { exposureVideoKey } from "./exposure-video-identity";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { DistributionLearningReset } from "./learning-reset-repository";
import { createPersistedFeedFlow } from "./persisted-feed-flow";
import { DistributionProfileEntries } from "./profile-entry-service";

export async function testLoadedFeedMemory(t: TestContext, db: PrismaClient, activationId: string) {
  const context = { surface: "home" as const, communitySlug: null };
  const ranking = { from: new Date(Date.now() - 180000), until: new Date(Date.now() + 120000) };
  const input = { hiddenProfessionalIds: new Set<string>(), retireLoadedVideos: true };
  const legacy = { hiddenProfessionalIds: new Set<string>() };
  const flow = () => createPersistedFeedFlow(db, context, ranking, activationId);
  const states = new DistributionFeedStateRepository(db, activationId);
  const profiles = new DistributionProfileEntries(db, activationId);

  await t.test(
    "TASK489 loaded memory retires only the delivery; original interest wins",
    async () => {
      const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
      const initial = await flow().start(viewer, input, randomUUID());
      assert.equal(initial.status, "ready");
      if (initial.status !== "ready") throw new Error("Expected loaded feed");
      const [retired, positive] = initial.state.members;
      const issuedAt = new Date();
      const measurements = new DistributionExposureRepository(
        db,
        activationId,
        async () => true,
        () => new Date(issuedAt.getTime() + 6000),
      );
      for (const member of initial.state.members) {
        assert.equal(
          await measurements.record(
            viewer,
            {
              id: randomUUID(),
              professionalId: member.professionalId,
              videoKey: exposureVideoKey(member.candidate),
              contextKey: "community:reels:loaded",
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
          ),
          "created",
        );
      }
      assert.equal(
        await profiles.record(viewer, { exposureId: positive.exposureId, eventId: randomUUID() }),
        true,
      );
      const resumed = await flow().current(viewer, initial.state.id, input);
      assert.equal(resumed.status, "ready");
      if (resumed.status !== "ready") throw new Error("Expected positive member");
      assert.deepEqual(
        resumed.state.members.map((m) => m.exposureId),
        [positive.exposureId],
      );
      assert.deepEqual(resumed.changes, [
        { type: "retireVideo", exposureId: retired.exposureId, reason: "recent_memory" },
      ]);
      assert.equal(resumed.state.revision, initial.state.revision);
      assert.deepEqual(await states.read(viewer, context, initial.state.id), initial.state);
      const oldClient = await flow().current(viewer, initial.state.id, legacy);
      assert.equal(oldClient.status, "ready");
      if (oldClient.status !== "ready") throw new Error("Expected legacy delivery");
      assert.equal(oldClient.state.members.length, 2);
      assert.equal(oldClient.changes, undefined);
      assert.equal((await flow().advance(viewer, initial.state.id, 0, legacy)).status, "pending");
      const results = await Promise.all([
        flow().advance(viewer, initial.state.id, 0, input),
        flow().advance(viewer, initial.state.id, 0, input),
      ]);
      assert.equal(results.filter((r) => r.status === "conflict").length, 1);
      const next = results.find((r) => r.status === "ready");
      assert.ok(next && next.status === "ready");
      const neutral = next.state.members.find((m) => m.professionalId === retired.professionalId);
      const interested = next.state.members.find(
        (m) => m.professionalId === positive.professionalId,
      );
      assert.ok(neutral, "retirement does not exclude the professional from the queue");
      assert.notEqual(neutral.videoId, retired.videoId);
      assert.equal(neutral.interestedBatches, 0);
      assert.equal(neutral.weakBatches, 0);
      assert.equal(
        interested?.interestedBatches,
        1,
        "original positive evidence precedes retirement",
      );
      const original = await db.distribution_video_exposure.findUniqueOrThrow({
        where: { id: retired.exposureId },
      });
      assert.equal(original.qualified, false);
      assert.equal(original.effective_ms, 0);
      assert.equal(initial.state.members[0].closed, false);
      // A later external consumption is neutral even for a professional with retained interest.
      const currentIssuedAt = new Date();
      const later = new DistributionExposureRepository(
        db,
        activationId,
        async () => true,
        () => new Date(currentIssuedAt.getTime() + 6000),
      );
      for (const member of next.state.members) {
        await later.record(
          viewer,
          {
            id: randomUUID(),
            professionalId: member.professionalId,
            videoKey: exposureVideoKey(member.candidate),
            contextKey: "community:reels:loaded",
            issuedAt: currentIssuedAt,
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
      const continued = await flow().advance(viewer, next.state.id, next.state.revision, input);
      assert.ok(continued.status === "ready");
      const retained = continued.state.members.find(
        (m) => m.professionalId === positive.professionalId,
      );
      assert.equal(retained?.interestedBatches, 1);
      assert.equal(retained?.weakBatches, 0, "external retirement never spends the second chance");
      const other = { ...viewer, visitorKey: randomUUID() };
      assert.equal((await flow().current(other, initial.state.id, input)).status, "disabled");
      assert.equal(
        (await flow().current({ ...viewer, measurementAllowed: false }, initial.state.id, input))
          .status,
        "disabled",
      );
      const reset = new DistributionLearningReset(db);
      const sessionId = randomUUID();
      await db.visitor_session.create({
        data: { visitor_id: viewer.visitorKey, session_id: sessionId },
      });
      try {
        assert.equal(await reset.reset({ visitorId: viewer.visitorKey, sessionId }), true);
      } finally {
        await db.visitor_session.deleteMany({
          where: { visitor_id: viewer.visitorKey, session_id: sessionId },
        });
        await db.distribution_learning_boundary.deleteMany({
          where: { visitor_key: `v:${viewer.visitorKey}` },
        });
      }
      assert.equal((await flow().current(viewer, initial.state.id, input)).status, "disabled");
    },
  );
}
