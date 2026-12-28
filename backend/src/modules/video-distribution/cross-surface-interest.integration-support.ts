import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { DistributionBatchInterest } from "./batch-interest-service";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { feedCandidateKey } from "./feed-batch-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { createObservedFeedBatch, type ObservedFeedMember } from "./observed-feed-batch-service";
import { createPersistedFeedFlow } from "./persisted-feed-flow";
import { DistributionProfileEntries } from "./profile-entry-service";

export async function testCrossSurfaceInterest(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionalId: string,
  communitySlug: string,
) {
  const catalog = new DistributionFeedCandidatesRepository(db);
  const lookup = async (index: number) => {
    const candidate = await catalog.lookup({
      professionalId,
      kind: "original",
      postId: `${professionalId}-${index}`,
      replyId: null,
      mediaId: null,
    });
    assert.ok(candidate);
    return candidate;
  };
  const original = await lookup(0);
  const external = await lookup(1);
  const now = Date.now();
  const tracking = new DistributionExposureTracking(db, activationId);
  const interest = new DistributionBatchInterest(db, activationId);
  const profiles = new DistributionProfileEntries(db, activationId);
  const service = createObservedFeedBatch(
    db,
    {
      surface: "home",
      from: new Date(now - 180000),
      until: new Date(now + 120000),
    },
    activationId,
  );
  const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
  const issue = async (candidate = original, offset = -90000, owner = viewer) => {
    const id = randomUUID();
    assert.ok(
      await tracking.issue(owner, {
        ...candidate,
        id,
        issuedAt: new Date(now + offset),
        surface: "post",
      }),
    );
    return id;
  };
  const originalId = await issue();
  const member: ObservedFeedMember = {
    professionalId,
    candidate: original,
    videoId: feedCandidateKey(original),
    exposureId: originalId,
    interestedBatches: 0,
    weakBatches: 0,
    closed: false,
  };
  const input = {
    professionalIds: [professionalId],
    communitySlug,
    previous: [member],
    seenVideoIds: new Set<string>(),
    skippedVideoIds: new Set<string>(),
    hiddenProfessionalIds: new Set<string>(),
    recentPostIds: [],
  };
  const related = async () => (await interest.read(viewer, [originalId], true)).get(originalId);
  await t.test(
    "external profile interest excludes other visitors and older deliveries",
    async () => {
      const other = { ...viewer, visitorKey: randomUUID() };
      const foreign = await issue(external, -60000, other);
      assert.equal(
        await profiles.record(other, { exposureId: foreign, eventId: randomUUID() }),
        true,
      );
      const older = await issue(external, -100000);
      assert.equal(
        await profiles.record(viewer, { exposureId: older, eventId: randomUUID() }),
        true,
      );
      assert.equal((await related())?.relatedInterest, false);
      assert.equal((await service.next(viewer, input)).status, "pending");
    },
  );
  const externalId = await issue(external, -60000);
  const play = async (milliseconds: number) => {
    assert.equal(
      await tracking.heartbeat(viewer, {
        exposureId: externalId,
        intervals: [
          {
            startMs: 0,
            endMs: milliseconds,
            mediaStartMs: 0,
            mediaEndMs: milliseconds,
            playbackRate: 1,
            visibleFraction: 0.8,
            playing: true,
            buffering: false,
            documentVisible: true,
          },
        ],
      }),
      "updated",
    );
  };
  await t.test(
    "external retention continues the professional without crediting the original",
    async () => {
      await play(5000);
      assert.equal((await related())?.relatedInterest, false);
      await play(15000);
      const evidence = await related();
      assert.equal(evidence?.relatedInterest, true);
      assert.equal(evidence?.interested, false);
      assert.equal(evidence?.qualified, false);
      const next = await service.next(viewer, input);
      assert.equal(next.status, "ready");
      assert.equal(next.members[0]?.reason, "continuation");
      assert.equal(next.members[0]?.interestedBatches, 1);
      assert.notEqual(next.members[0]?.videoId, member.videoId);
      assert.equal(
        (await interest.read({ ...viewer, measurementAllowed: false }, [originalId], true)).size,
        0,
      );
      const newerId = await issue(original, -30000);
      assert.equal(
        (await interest.read(viewer, [newerId], true)).get(newerId)?.relatedInterest,
        false,
      );
      const hidden = await service.next(viewer, {
        ...input,
        hiddenProfessionalIds: new Set([professionalId]),
      });
      assert.equal(hidden.members.length, 0);
    },
  );
  await t.test(
    "removed external content cannot sustain interest and profile visits can",
    async () => {
      assert.ok(external.postId);
      await db.community_post.update({ where: { id: external.postId }, data: { deleted: true } });
      try {
        assert.equal((await related())?.relatedInterest, false);
      } finally {
        await db.community_post.update({
          where: { id: external.postId },
          data: { deleted: false },
        });
      }
      const freshId = await issue(original, -20000);
      const profileId = await issue(external, -10000);
      assert.equal(
        await profiles.record(viewer, { exposureId: profileId, eventId: randomUUID() }),
        true,
      );
      const evidence = (await interest.read(viewer, [freshId], true)).get(freshId);
      assert.equal(evidence?.relatedInterest, true);
      assert.equal(evidence?.profileVisit, false);
    },
  );
  await t.test(
    "persisted flow retains external profile interest only for the next delivery",
    async () => {
      const fresh = { ...viewer, visitorKey: randomUUID() };
      const flow = createPersistedFeedFlow(
        db,
        { surface: "home", communitySlug: null },
        { from: new Date(now - 180000), until: new Date(Date.now() + 120000) },
        activationId,
      );
      const states = new DistributionFeedStateRepository(db, activationId);
      const options = { hiddenProfessionalIds: new Set<string>(), retireLoadedVideos: true };
      const started = await flow.start(fresh, options, randomUUID());
      assert.equal(started.status, "ready");
      if (started.status !== "ready") throw new Error("Expected real feed");
      const target = started.state.members[0];
      const externalId = randomUUID();
      assert.ok(
        await tracking.issue(fresh, {
          ...target.candidate,
          id: externalId,
          issuedAt: new Date(),
          surface: "post",
        }),
      );
      assert.equal(
        await profiles.record(fresh, {
          exposureId: externalId,
          eventId: randomUUID(),
        }),
        true,
      );
      let revision = started.state.revision;
      for (const item of started.state.members) {
        const closed = await states.closeObservation(
          fresh,
          started.state.id,
          revision,
          item.exposureId,
        );
        assert.equal(closed.status, "accepted");
        if (closed.status !== "accepted") throw new Error("Expected closure");
        revision = closed.revision;
      }
      const advanced = await flow.advance(fresh, started.state.id, revision, options);
      assert.equal(advanced.status, "ready");
      if (advanced.status !== "ready") throw new Error("Expected continuation");
      const retained = advanced.state.members.find(
        (item) => item.professionalId === target.professionalId,
      );
      assert.ok(retained);
      assert.equal(retained.interestedBatches, 1);
      assert.equal(retained.weakBatches, 0);
      assert.notEqual(retained.videoId, target.videoId);
      assert.equal(
        (await interest.read(fresh, [retained.exposureId], true)).get(retained.exposureId)
          ?.relatedInterest,
        false,
      );
    },
  );
}
