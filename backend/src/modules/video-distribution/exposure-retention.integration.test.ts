import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { retainVideoContactOrigin } from "./contact-attribution-service";
import { DistributionContactResults } from "./contact-results-repository";
import { DistributionExposureRepository } from "./exposure-repository";
import { EXPOSURE_RETENTION_MS } from "./exposure-retention-policy";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { retainWritableExposure } from "./exposure-write-lock";
import { feedCandidateKey } from "./feed-batch-service";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { DistributionPresentationCandidates } from "./presentation-candidates-repository";
import { DistributionProfileEntries } from "./profile-entry-service";
import { DistributionVideoActions } from "./video-action-service";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("expired measurement cannot reopen history or block a real contact", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const professional = randomUUID(),
    actor = randomUUID(),
    activation = randomUUID();
  const profile = randomUUID(),
    plan = randomUUID(),
    exposureId = randomUUID();
  const issuedAt = new Date(Date.now() - 60000);
  let current = new Date(issuedAt.getTime() + 10000);
  const now = () => current;
  const deadline = issuedAt.getTime() + EXPOSURE_RETENTION_MS;
  const permitted = async () => true;
  const viewer = { userId: actor, visitorKey: randomUUID(), measurementAllowed: true };
  const tracking = new DistributionExposureTracking(db, activation, permitted, now);
  const repository = new DistributionExposureRepository(db, activation, permitted, now);
  const entries = new DistributionProfileEntries(db, activation, permitted, now);
  const actions = new DistributionVideoActions(db, activation, permitted, now);
  const results = new DistributionContactResults(db, activation, permitted);
  try {
    await db.subscription_plan.create({ data: { id: plan, slug: `qa-${plan}`, name: "QA" } });
    await db.user.create({
      data: {
        id: professional,
        name: "Retention QA",
        email: `${professional}@example.invalid`,
        role: "psicologo",
        psychologist_profile: {
          create: {
            id: profile,
            published: true,
            crp_status: "aprovado",
            subscriptions: { create: { plan_id: plan, status: "ativa" } },
          },
        },
      },
    });
    await db.user.create({
      data: {
        id: actor,
        name: "QA viewer",
        email: `${actor}@example.invalid`,
        role: "paciente",
      },
    });
    await db.distribution_activation.create({
      data: {
        id: activation,
        activated_at: new Date(issuedAt.getTime() - 1000),
      },
    });
    const asset = await db.video_asset.create({
      data: {
        owner_id: professional,
        context_id: profile,
        purpose: "profile_presentation",
        status: "ready",
        provider_uid: randomUUID(),
        mime_type: "video/mp4",
        size_bytes: 100,
        upload_expires_at: new Date(),
        duration_seconds: 60,
      },
    });
    await db.psychologist_profile.update({
      where: { id: profile },
      data: { video_url: videoAssetPlaybackReference(asset.id) },
    });
    const candidate = await new DistributionPresentationCandidates(db).lookup(professional);
    assert.ok(candidate);
    const delivery = { ...candidate, id: exposureId, issuedAt, surface: "directory" as const };
    assert.ok(await tracking.issue(viewer, delivery));
    const intervals = [
      {
        startMs: 0,
        endMs: 5000,
        visibleFraction: 0.8,
        playing: true,
        buffering: false,
        documentVisible: true,
      },
    ];
    assert.equal(await tracking.heartbeat(viewer, { exposureId, intervals }), "updated");
    await db.psychologist_favorite.create({
      data: { user_id: actor, psychologist_id: professional },
    });
    const origin = { distribution_exposure_id: exposureId, distribution_profile_entry_id: null };

    await t.test("the final millisecond remains writable for all attribution paths", async () => {
      current = new Date(deadline - 1);
      assert.ok(await tracking.currentExposure(viewer, exposureId));
      assert.equal(await entries.record(viewer, { eventId: randomUUID(), exposureId }), true);
      assert.equal(
        await actions.record(viewer, { exposureId, action: "favoriteProfessional" }),
        true,
      );
      assert.deepEqual(await entries.contactOrigin(viewer, professional, { exposureId }), origin);
      assert.deepEqual(
        await db.$transaction((tx) => retainVideoContactOrigin(tx, origin, now)),
        origin,
      );
    });

    await t.test("expiry refuses late events without removing existing evidence", async () => {
      const before = await db.distribution_video_exposure.findUniqueOrThrow({
        where: { id: exposureId },
      });
      const memories = await db.distribution_video_memory.findMany({
        where: { activation_id: activation },
      });
      const visits = await db.distribution_profile_entry.count({
        where: { exposure_id: exposureId },
      });
      current = new Date(deadline);
      assert.equal(await tracking.currentExposure(viewer, exposureId), null);
      assert.equal(await tracking.heartbeat(viewer, { exposureId, intervals }), "unavailable");
      assert.equal(await tracking.finish(viewer, exposureId), false);
      assert.equal(await repository.finish(viewer, exposureId), false);
      assert.equal(await tracking.issue(viewer, { ...delivery, id: randomUUID() }), null);
      assert.equal(await entries.record(viewer, { eventId: randomUUID(), exposureId }), false);
      assert.equal(
        await actions.record(viewer, { exposureId, action: "favoriteProfessional" }),
        false,
      );
      assert.equal(await entries.contactOrigin(viewer, professional, { exposureId }), null);
      assert.equal(await entries.contactOrigin(viewer, professional, { fromProfile: true }), null);
      assert.deepEqual(
        await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: exposureId } }),
        before,
      );
      assert.deepEqual(
        await db.distribution_video_memory.findMany({ where: { activation_id: activation } }),
        memories,
      );
      assert.equal(
        await db.distribution_profile_entry.count({ where: { exposure_id: exposureId } }),
        visits,
      );
    });

    await t.test("expired attribution still allows one lifetime result, never two", async () => {
      const record = async () =>
        db.$transaction(async (tx) => {
          const retained = await retainVideoContactOrigin(tx, origin, now);
          assert.equal(retained, null);
          return tx.contact_request.create({
            data: {
              user_id: actor,
              psychologist_id: professional,
              channel: "whatsapp",
              distribution_confirmed: true,
              ...(retained ?? {}),
            },
          });
        });
      const first = await record();
      assert.equal(first.distribution_exposure_id, null);
      assert.equal(await results.record(first.id), "recorded");
      assert.equal(await results.record((await record()).id), "duplicate");
      assert.equal(
        await db.distribution_contact_result.count({ where: { activation_id: activation } }),
        1,
      );
    });

    await t.test(
      "closing a still-live flow does not manufacture a skip from an expired video",
      async () => {
        current = new Date(issuedAt.getTime() + 10000);
        const weakId = randomUUID();
        assert.ok(await tracking.issue(viewer, { ...delivery, id: weakId, surface: "home" }));
        assert.equal(
          await tracking.heartbeat(viewer, {
            exposureId: weakId,
            intervals: [
              {
                ...intervals[0],
                endMs: 1000,
                mediaStartMs: 0,
                mediaEndMs: 1000,
                playbackRate: 1,
              },
            ],
          }),
          "updated",
        );
        const selected = {
          ...candidate,
          postId: null,
          replyId: null,
          mediaId: null,
          communitySlug: "" as const,
        };
        const states = new DistributionFeedStateRepository(db, activation, permitted, now);
        const state = await states.create(viewer, { surface: "home", communitySlug: null }, [
          {
            professionalId: professional,
            videoId: feedCandidateKey(selected),
            exposureId: weakId,
            interestedBatches: 0,
            weakBatches: 0,
            closed: false,
            candidate: selected,
          },
        ]);
        assert.ok(state);
        const before = await db.distribution_video_memory.findMany({
          where: { activation_id: activation },
        });
        current = new Date(deadline);
        assert.equal(
          (await states.closeObservation(viewer, state.id, state.revision, weakId)).status,
          "accepted",
        );
        assert.deepEqual(
          await db.distribution_video_memory.findMany({ where: { activation_id: activation } }),
          before,
        );
      },
    );

    await t.test(
      "a request waiting on a row lock rechecks the clock after acquiring it",
      async () => {
        current = new Date(deadline - 1);
        const locked = deferred<void>();
        const release = deferred<void>();
        const blocker = db.$transaction(
          async (tx) => {
            await tx.$queryRaw`SELECT id FROM distribution_video_exposures WHERE id = ${exposureId} FOR UPDATE`;
            locked.resolve();
            await release.promise;
          },
          { timeout: 15000 },
        );
        await locked.promise;
        const started = deferred<number>();
        const pending = db.$transaction(
          async (tx) => {
            const [connection] = await tx.$queryRaw<
              { pid: number }[]
            >`SELECT pg_backend_pid() AS pid`;
            started.resolve(connection.pid);
            return retainWritableExposure(tx, exposureId, now);
          },
          { timeout: 15000 },
        );
        try {
          const pid = await started.promise;
          let waiting = false;
          for (let attempt = 0; attempt < 100; attempt++) {
            const [state] = await db.$queryRaw<{ waiting: boolean }[]>`
            SELECT wait_event_type = 'Lock' AS waiting FROM pg_stat_activity WHERE pid = ${pid}
          `;
            if (state?.waiting) {
              waiting = true;
              break;
            }
            await new Promise((resolve) => setTimeout(resolve, 20));
          }
          assert.equal(waiting, true);
          current = new Date(deadline);
        } finally {
          release.resolve();
          await blocker;
        }
        assert.equal(await pending, false);
      },
    );
  } finally {
    await db.distribution_feed_state.deleteMany({ where: { activation_id: activation } });
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activation } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activation } });
    await db.distribution_video_memory.deleteMany({ where: { activation_id: activation } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.user.deleteMany({ where: { id: { in: [actor, professional] } } });
    await db.subscription_plan.deleteMany({ where: { id: plan } });
    await db.$disconnect();
  }
});
