import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import {
  videoAssetIdFromReference,
  videoAssetPlaybackReference,
} from "@/infra/video-stream/reference";
import { testCrossSurfaceInterest } from "./cross-surface-interest.integration-support";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import type { FeedBatchSelection } from "./feed-batch-service";
import { testFeedClosure } from "./feed-close.integration-support";
import { testFeedFlowHttp } from "./feed-flow-http.integration-support";
import { testFeedFlowPresentation } from "./feed-flow-presentation.integration-support";
import { testFeedProfessionals } from "./feed-professionals.integration-support";
import { testFeedReload } from "./feed-reload.integration-support";
import { testFeedState } from "./feed-state.integration-support";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { testHiddenProfessionals } from "./hidden-professionals.integration-support";
import { testLoadedFeedMemory } from "./loaded-feed-memory.integration-support";
import {
  createObservedFeedBatch,
  type ObservedFeedBatchInput,
  type ObservedFeedMember,
} from "./observed-feed-batch-service";
import { testPersistedFeedFlow } from "./persisted-feed-flow.integration-support";
import { testPresentationFeed } from "./presentation-feed.integration-support";
import { DistributionProfileEntries } from "./profile-entry-service";

test("observed batches compose real catalog, ranking, playback, profile and contacts", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const planId = randomUUID();
  const communityId = randomUUID();
  const communitySlug = `qa-${communityId}`;
  const professionals = [randomUUID(), randomUUID()];
  const [a, b] = professionals;
  const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
  const issuedAt = new Date(Date.now() - 120_000);
  const context = {
    surface: "home" as const,
    from: new Date(Date.now() - 180_000),
    until: new Date(Date.now() + 120_000),
  };
  const service = createObservedFeedBatch(db, context, activationId);
  const tracking = new DistributionExposureTracking(db, activationId);
  const profiles = new DistributionProfileEntries(db, activationId);
  const input: ObservedFeedBatchInput = {
    professionalIds: professionals,
    communitySlug,
    previous: [],
    seenVideoIds: new Set(),
    skippedVideoIds: new Set(),
    hiddenProfessionalIds: new Set(),
    recentPostIds: [],
  };
  type Member = Extract<FeedBatchSelection, { status: "ready" }>["members"][number];
  const observe = async (member: Member): Promise<ObservedFeedMember> => {
    const exposureId = randomUUID();
    assert.deepEqual(
      await tracking.issue(viewer, {
        ...member.candidate,
        id: exposureId,
        issuedAt,
        surface: "home",
      }),
      { exposureId },
    );
    return { ...member, exposureId, closed: false };
  };
  const play = async (member: ObservedFeedMember, milliseconds: number) => {
    assert.equal(
      await tracking.heartbeat(viewer, {
        exposureId: member.exposureId,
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
  try {
    await db.subscription_plan.create({ data: { id: planId, slug: `qa-${planId}`, name: "QA" } });
    await db.community.create({
      data: { id: communityId, slug: communitySlug, name: "QA observed feed" },
    });
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: context.from },
    });
    for (const [position, professionalId] of professionals.entries()) {
      await db.user.create({
        data: {
          id: professionalId,
          name: "QA",
          email: `${professionalId}@example.invalid`,
          role: "psicologo",
          psychologist_profile: {
            create: {
              published: true,
              crp_status: "aprovado",
              subscriptions: { create: { plan_id: planId, status: "ativa" } },
            },
          },
        },
      });
      await db.distribution_initial_position.create({
        data: {
          professional_id: professionalId,
          activation_id: activationId,
          position,
        },
      });
      for (let index = 0; index < 4; index++) {
        const asset = await db.video_asset.create({
          data: {
            owner_id: professionalId,
            purpose: "community_post",
            context_id: communitySlug,
            status: "ready",
            provider_uid: randomUUID(),
            mime_type: "video/mp4",
            size_bytes: 100,
            duration_seconds: 30,
            upload_expires_at: new Date(),
          },
        });
        await db.community_post.create({
          data: {
            id: `${professionalId}-${index}`,
            author_id: professionalId,
            community_id: communityId,
            title: "QA",
            content: "QA",
            media_type: "video",
            media_url: videoAssetPlaybackReference(asset.id),
          },
        });
      }
    }
    await testFeedProfessionals(t, db, activationId, professionals, communitySlug);
    await testHiddenProfessionals(t, db, activationId, professionals, communitySlug);
    const first = await service.next(viewer, input);
    assert.equal(first.status, "ready");
    assert.deepEqual(
      first.members.map((member) => member.professionalId),
      professionals,
    );
    const previous: ObservedFeedMember[] = [];
    for (const member of first.members) previous.push(await observe(member));
    const before = structuredClone(previous);
    await testFeedFlowPresentation(t, db, activationId, previous);
    await testFeedState(t, db, activationId, viewer, previous);
    await testPersistedFeedFlow(t, db, activationId, professionals, communitySlug);
    await testFeedReload(t, db, activationId);
    await testLoadedFeedMemory(t, db, activationId);
    await testCrossSurfaceInterest(t, db, activationId, professionals[0], communitySlug);
    await testPresentationFeed(t, db, activationId, professionals[0], communitySlug);
    await testFeedClosure(t, db, activationId, previous);
    await testFeedFlowHttp(t, db, activationId, communitySlug);
    await t.test(
      "open observations wait; closed unmeasured observations advance neutrally",
      async () => {
        assert.equal((await service.next(viewer, { ...input, previous })).status, "pending");
        const neutral = await service.next(viewer, {
          ...input,
          previous: previous.map((member) => ({ ...member, closed: true })),
        });
        assert.equal(neutral.status, "ready");
        assert.equal(neutral.members.length, 0);
        for (const weakBatches of [0, 1]) {
          const retained = await service.next(viewer, {
            ...input,
            previous: previous.map((member) => ({
              ...member,
              closed: true,
              interestedBatches: 2,
              weakBatches,
            })),
          });
          assert.equal(retained.status, "ready");
          assert.deepEqual(
            retained.members.map((member) => member.professionalId),
            professionals,
          );
          assert.ok(
            retained.members.every(
              (member) => member.interestedBatches === 2 && member.weakBatches === weakBatches,
            ),
          );
        }
      },
    );
    await t.test(
      "profile and retention preserve both professionals using different videos",
      async () => {
        assert.equal(
          await profiles.record(viewer, {
            exposureId: previous[0].exposureId,
            eventId: randomUUID(),
          }),
          true,
        );
        await play(previous[1], 15_000);
        const next = await service.next(viewer, { ...input, previous });
        assert.equal(next.status, "ready");
        assert.deepEqual(
          next.members.map((member) => member.professionalId),
          [a, b],
        );
        assert.ok(
          next.members.every(
            (member) => member.reason === "continuation" && member.interestedBatches === 1,
          ),
        );
        assert.ok(
          next.members.every(
            (member) => !first.members.some((old) => old.videoId === member.videoId),
          ),
        );
        assert.deepEqual(previous, before);
        assert.deepEqual(await service.next(viewer, { ...input, previous }), next);
        const states = new DistributionFeedStateRepository(db, activationId);
        const feedContext = { surface: "home" as const, communitySlug: null };
        const saved = await states.create(viewer, feedContext, previous);
        assert.ok(saved);
        const resumed = await new DistributionFeedStateRepository(db, activationId).read(
          viewer,
          feedContext,
          saved.id,
        );
        assert.ok(resumed);
        assert.deepEqual(await service.next(viewer, { ...input, previous: resumed.members }), next);
      },
    );
    await t.test(
      "a confirmed WhatsApp departure removes only that professional before the worker",
      async () => {
        const feedContext = { surface: "home" as const, communitySlug: null };
        const saved = await new DistributionFeedStateRepository(db, activationId).create(
          viewer,
          feedContext,
          previous,
        );
        assert.ok(saved);
        await db.contact_request.create({
          data: {
            psychologist_id: a,
            visitor_key: viewer.visitorKey,
            distribution_confirmed: true,
          },
        });
        const restored = await new DistributionFeedStateRepository(db, activationId).read(
          viewer,
          feedContext,
          saved.id,
        );
        assert.ok(restored);
        const next = await service.next(viewer, { ...input, previous: restored.members });
        assert.equal(next.status, "ready");
        assert.deepEqual(
          next.members.map((member) => member.professionalId),
          [b],
        );
        assert.equal(next.members[0].reason, "continuation");
        assert.equal(next.members[0].interestedBatches, 1);
      },
    );
    // Additional observations below use the real successor, not invented progress.
    const second = (await service.next(viewer, { ...input, previous })).members[0];
    assert.ok(second);
    const weak = await observe(second);
    await play(weak, 1000);
    const following = {
      ...input,
      professionalIds: [b],
      skippedVideoIds: new Set([previous[1].videoId]),
      previous: [weak],
    };
    await t.test("weak playback is not rejection until the observation closes", async () => {
      assert.equal((await service.next(viewer, following)).status, "pending");
    });
    const closed = { ...weak, closed: true };
    const third = await service.next(viewer, { ...following, previous: [closed] });
    await t.test("one weak successor receives the approved second chance", async () => {
      assert.equal(third.status, "ready");
      assert.equal(third.members.length, 1);
      assert.equal(third.members[0].professionalId, b);
      assert.equal(third.members[0].weakBatches, 1);
      assert.equal(third.members[0].interestedBatches, 1);
      assert.notEqual(third.members[0].videoId, second.videoId);
    });
    const last = await observe(third.members[0]);
    await play(last, 1000);
    const finalInput = {
      ...following,
      skippedVideoIds: new Set([previous[1].videoId, second.videoId]),
      previous: [{ ...last, closed: true }],
    };
    await t.test("a second weak observation replaces the professional locally", async () => {
      assert.deepEqual(await service.next(viewer, finalInput), { status: "ready", members: [] });
    });
    await t.test("renewed retention resets the second-chance counter", async () => {
      await play(last, 15_000);
      const restored = await service.next(viewer, finalInput);
      assert.equal(restored.members.length, 1);
      assert.equal(restored.members[0].weakBatches, 0);
      assert.equal(restored.members[0].interestedBatches, 2);
    });
    await t.test(
      "removed media preserves prior interest without spending the second chance",
      async () => {
        const assetId = videoAssetIdFromReference(weak.candidate.mediaUrl)!;
        const unavailableInput = { ...following, previous: [closed] };
        const snapshot = structuredClone(unavailableInput);
        await db.video_asset.update({ where: { id: assetId }, data: { status: "processing" } });
        try {
          const replacement = await service.next(viewer, unavailableInput);
          assert.equal(replacement.status, "ready");
          assert.equal(replacement.members.length, 1);
          assert.equal(replacement.members[0].professionalId, b);
          assert.notEqual(replacement.members[0].videoId, weak.videoId);
          assert.equal(replacement.members[0].interestedBatches, weak.interestedBatches);
          assert.equal(replacement.members[0].weakBatches, weak.weakBatches);
          assert.deepEqual(unavailableInput, snapshot);
        } finally {
          await db.video_asset.update({ where: { id: assetId }, data: { status: "ready" } });
        }
      },
    );
    await t.test("interest and contact history remain local to the visitor", async () => {
      const other = { ...viewer, visitorKey: randomUUID() };
      assert.equal((await service.next(other, { ...input, previous })).status, "pending");
      const fresh = await service.next(other, input);
      assert.deepEqual(
        fresh.members.map((member) => member.professionalId),
        [a, b],
      );
      assert.ok(fresh.members.every((member) => member.interestedBatches === 0));
      const denied = await service.next(
        { ...viewer, measurementAllowed: false },
        { ...input, previous },
      );
      assert.ok(denied.members.every((member) => member.reason !== "continuation"));
      assert.deepEqual(
        denied.members.map((member) => member.videoId),
        first.members.map((member) => member.videoId),
      );
    });
    await t.test("mismatched or repeated trusted delivery metadata fails explicitly", async () => {
      await assert.rejects(() =>
        service.next(viewer, { ...input, previous: [previous[0], previous[0]] }),
      );
      await assert.rejects(() =>
        service.next(viewer, {
          ...input,
          previous: [{ ...previous[1], exposureId: previous[0].exposureId }],
        }),
      );
      await assert.rejects(() =>
        service.next(viewer, {
          ...input,
          previous: [{ ...previous[0], videoId: "different-video" }],
        }),
      );
    });
  } finally {
    await db.distribution_feed_state.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.community.deleteMany({ where: { id: communityId } });
    await db.user.deleteMany({ where: { id: { in: professionals } } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
