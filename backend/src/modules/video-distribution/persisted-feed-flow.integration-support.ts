import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { DistributionExposureRepository } from "./exposure-repository";
import { exposureVideoKey } from "./exposure-video-identity";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { createPersistedFeedFlow } from "./persisted-feed-flow";
import { DistributionProfileEntries } from "./profile-entry-service";

export async function testPersistedFeedFlow(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionalIds: string[],
  communitySlug: string,
) {
  const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
  const context = { surface: "home" as const, communitySlug: null };
  const ranking = { from: new Date(Date.now() - 180_000), until: new Date(Date.now() + 120_000) };
  const input = { hiddenProfessionalIds: new Set<string>() };
  const flow = () => createPersistedFeedFlow(db, context, ranking, activationId);
  const profiles = new DistributionProfileEntries(db, activationId);
  const first = await flow().start(viewer, input);
  assert.equal(first.status, "ready");
  if (first.status !== "ready") throw new Error("Expected initial feed");
  let state = first.state;
  const startedAt = state.startedAt;
  assert.ok(startedAt instanceof Date);
  const interested = async (exposureId: string) =>
    assert.equal(
      await profiles.record(viewer, {
        exposureId,
        eventId: randomUUID(),
      }),
      true,
    );

  await t.test(
    "persisted flow reload preserves delivery IDs without another exposure",
    async () => {
      const count = await db.distribution_video_exposure.count({
        where: { activation_id: activationId },
      });
      assert.deepEqual(await flow().current(viewer, state.id, input), first);
      const untrustedInput = { ...input, professionalIds: [] };
      assert.deepEqual(await flow().current(viewer, state.id, untrustedInput), first);
      assert.deepEqual(
        state.history.deliveredVideoIds,
        state.members.map((m) => m.videoId),
      );
      assert.deepEqual(
        state.history.recentPostIds,
        state.members.map((m) => m.candidate.postId),
      );
      assert.equal(
        await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
        count,
      );
    },
  );
  await t.test("pending observation never consumes a revision or another delivery", async () => {
    assert.deepEqual(await flow().advance(viewer, state.id, 0, input), { status: "pending" });
    assert.deepEqual(await flow().current(viewer, state.id, input), first);
  });
  await t.test("resume omits unavailable media without spending interest or revision", async () => {
    const member = state.members[0];
    const assetId = videoAssetIdFromReference(member.candidate.mediaUrl)!;
    await db.video_asset.update({ where: { id: assetId }, data: { status: "processing" } });
    try {
      const resumed = await flow().current(viewer, state.id, input);
      assert.equal(resumed.status, "ready");
      if (resumed.status !== "ready") throw new Error("Expected remaining media");
      assert.ok(resumed.state.members.every((m) => m.videoId !== member.videoId));
      assert.equal(resumed.state.revision, state.revision);
      assert.deepEqual(resumed.state.history, state.history);
    } finally {
      await db.video_asset.update({ where: { id: assetId }, data: { status: "ready" } });
    }
    assert.deepEqual(await flow().current(viewer, state.id, input), first);
  });
  await t.test("two concurrent advances commit exactly one successor and one history", async () => {
    for (const member of state.members) await interested(member.exposureId);
    const results = await Promise.all([
      flow().advance(viewer, state.id, 0, input),
      flow().advance(viewer, state.id, 0, input),
    ]);
    assert.equal(results.filter((result) => result.status === "conflict").length, 1);
    const winner = results.find((result) => result.status === "ready");
    assert.ok(winner && winner.status === "ready");
    state = winner.state;
    assert.deepEqual(state.startedAt, startedAt);
    assert.equal(state.revision, 1);
    assert.equal(state.history.deliveredVideoIds.length, 4);
    assert.equal(new Set(state.history.deliveredVideoIds).size, 4);
    assert.ok(state.members.every((m) => m.interestedBatches === 1));
    assert.deepEqual(await flow().advance(viewer, state.id, 0, input), { status: "conflict" });
    assert.deepEqual(await flow().current(viewer, state.id, input), winner);
    assert.equal(
      await db.distribution_video_exposure.count({
        where: {
          activation_id: activationId,
          visitor_key: `v:${viewer.visitorKey}`,
          qualified: true,
        },
      }),
      0,
    );
  });
  await t.test(
    "WhatsApp return hides only contacted professional and retains other interest",
    async () => {
      const remaining = state.members.find((m) => m.professionalId === professionalIds[1]);
      assert.ok(remaining);
      await interested(remaining.exposureId);
      await db.contact_request.create({
        data: {
          psychologist_id: professionalIds[0],
          visitor_key: viewer.visitorKey,
          distribution_confirmed: true,
        },
      });
      const resumed = await flow().current(viewer, state.id, input);
      assert.equal(resumed.status, "ready");
      if (resumed.status !== "ready") throw new Error("Expected remaining interest");
      assert.deepEqual(
        resumed.state.members.map((m) => m.professionalId),
        [professionalIds[1]],
      );
      assert.equal(resumed.state.revision, 1);
      const next = await flow().advance(viewer, state.id, 1, input);
      assert.equal(next.status, "ready");
      if (next.status !== "ready") throw new Error("Expected next feed");
      state = next.state;
      assert.deepEqual(
        state.members.map((m) => m.professionalId),
        [professionalIds[1]],
      );
      assert.equal(state.members[0].interestedBatches, 2);
      assert.equal(state.history.deliveredVideoIds.length, 5);
    },
  );
  await t.test("later batches never reintroduce an earlier delivered video", async () => {
    const before = new Set(state.history.deliveredVideoIds);
    await interested(state.members[0].exposureId);
    const next = await flow().advance(viewer, state.id, state.revision, input);
    assert.equal(next.status, "ready");
    if (next.status !== "ready") throw new Error("Expected last video");
    state = next.state;
    assert.ok(state.members.every((m) => !before.has(m.videoId)));
    assert.equal(state.history.deliveredVideoIds.length, 6);
    await interested(state.members[0].exposureId);
    const exhausted = await flow().advance(viewer, state.id, state.revision, input);
    assert.equal(exhausted.status, "exhausted");
    if (exhausted.status !== "exhausted") throw new Error("Expected exhausted flow");
    state = exhausted.state;
    assert.deepEqual(await flow().advance(viewer, state.id, state.revision, input), exhausted);
    assert.equal(await db.distribution_feed_delivery.count({ where: { state_id: state.id } }), 6);
  });
  await t.test("context and permission boundaries also apply to the lifecycle", async () => {
    const denied = { ...viewer, measurementAllowed: false };
    assert.deepEqual(await flow().start(denied, input), { status: "disabled" });
    assert.deepEqual(await flow().current(denied, state.id, input), { status: "disabled" });
    assert.deepEqual(await flow().advance(denied, state.id, state.revision, input), {
      status: "disabled",
    });
    assert.deepEqual(
      await flow().current({ ...viewer, visitorKey: randomUUID() }, state.id, input),
      { status: "disabled" },
    );
    const communityFlow = createPersistedFeedFlow(
      db,
      { surface: "community", communitySlug },
      ranking,
      activationId,
    );
    assert.deepEqual(await communityFlow.current(viewer, state.id, input), { status: "disabled" });
    const community = await communityFlow.start(viewer, input);
    assert.equal(community.status, "ready");
    if (community.status !== "ready") throw new Error("Expected community feed");
    assert.ok(community.state.members.every((m) => m.candidate.communitySlug === communitySlug));
    const hiddenThemeInput = { ...input, hiddenCommunitySlugs: new Set([communitySlug]) };
    const direct = await communityFlow.current(viewer, community.state.id, hiddenThemeInput);
    assert.equal(direct.status, "ready", "explicit navigation remains accessible");
    const filteredHome = await flow().current(viewer, state.id, hiddenThemeInput);
    if (filteredHome.status !== "ready" && filteredHome.status !== "exhausted")
      throw new Error("Expected filtered home");
    assert.ok(
      filteredHome.state.members.every(
        (member) => member.candidate.communitySlug !== communitySlug,
      ),
    );
    assert.deepEqual(await flow().current(viewer, community.state.id, input), {
      status: "disabled",
    });
    const hidden = await communityFlow.current(viewer, community.state.id, {
      ...input,
      hiddenProfessionalIds: new Set(professionalIds),
    });
    assert.equal(hidden.status, "exhausted");
  });
  await t.test(
    "watching other responses exhausts this flow, not the visitor's catalog",
    async () => {
      const visitor = { ...viewer, visitorKey: randomUUID() };
      const opened = await flow().start(visitor, input);
      if (opened.status !== "ready") throw new Error("Expected fresh flow");
      const catalog = new DistributionFeedCandidatesRepository(db);
      const issuedAt = new Date();
      const measurements = new DistributionExposureRepository(
        db,
        activationId,
        async () => true,
        () => new Date(issuedAt.getTime() + 6000),
      );
      for (const member of opened.state.members) {
        await profiles.record(visitor, { exposureId: member.exposureId, eventId: randomUUID() });
        for (const kind of ["original", "response"] as const) {
          const page = await catalog.page({ professionalId: member.professionalId, kind });
          assert.equal(page.nextAfterId, null, "test fixture fits one page");
          for (const candidate of page.candidates)
            await measurements.record(
              visitor,
              {
                id: randomUUID(),
                professionalId: candidate.professionalId,
                videoKey: exposureVideoKey(candidate),
                contextKey: "community:reels:qa",
                issuedAt,
                durationMs: 20000,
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
      }
      const next = await flow().advance(visitor, opened.state.id, opened.state.revision, input);
      assert.equal(next.status, "exhausted");
      if (next.status !== "exhausted") throw new Error("Expected observed catalog exclusion");
      assert.deepEqual(next.state.startedAt, opened.state.startedAt);
      const fresh = await flow().start(visitor, input);
      assert.equal(fresh.status, "ready", "a new flow can still reach previously seen videos");
    },
  );
}
