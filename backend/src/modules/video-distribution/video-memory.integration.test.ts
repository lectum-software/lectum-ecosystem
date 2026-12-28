import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionContactResults } from "./contact-results-repository";
import { DistributionExposureRepository } from "./exposure-repository";
import { DistributionLearningReset } from "./learning-reset-repository";
import { DistributionVideoMemory, rememberVideoEvidence } from "./video-memory-repository";

test("minimal video memory respects evidence, ownership and reset boundaries", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const [actor, other, professional] = Array.from({ length: 3 }, () => randomUUID());
  const activationId = randomUUID();
  const guest = randomUUID();
  const racingGuests = Array.from({ length: 3 }, () => randomUUID());
  const sessionId = randomUUID();
  const viewer = { userId: actor, visitorKey: null, measurementAllowed: true };
  const guestViewer = { ...viewer, userId: null, visitorKey: guest };
  const memory = new DistributionVideoMemory(db, activationId, async () => true);
  const reset = new DistributionLearningReset(db);
  const repo = new DistributionExposureRepository(db, activationId, async () => true);
  const results = new DistributionContactResults(db, activationId, async () => true);
  const interval = (ms: number) => ({
    startMs: 0,
    endMs: ms,
    mediaStartMs: 0,
    mediaEndMs: ms,
    playbackRate: 1,
    visibleFraction: 0.8,
    playing: true,
    buffering: false,
    documentVisible: true,
  });
  const issued = (videoKey = randomUUID()) => ({
    id: randomUUID(),
    professionalId: professional,
    videoKey,
    contextKey: "community:feed:qa",
    issuedAt: new Date(Date.now() - 10000),
    durationMs: 20000,
  });
  const close = async (id: string) =>
    db.$transaction(async (tx) => {
      const row = await tx.distribution_video_exposure.findUniqueOrThrow({ where: { id } });
      return rememberVideoEvidence(tx, row, true);
    });
  try {
    for (const id of [actor, other, professional])
      await db.user.create({
        data: {
          id,
          name: "QA video memory",
          email: `${id}@example.invalid`,
          role: id === professional ? "psicologo" : "paciente",
        },
      });
    await db.distribution_activation.create({
      data: {
        id: activationId,
        activated_at: new Date(Date.now() - 60000),
      },
    });
    await db.visitor_session.create({ data: { visitor_id: guest, session_id: sessionId } });

    await t.test(
      "qualified evidence is durable and repeated heartbeats do not duplicate it",
      async () => {
        const item = issued();
        await repo.record(viewer, item, [interval(4999)]);
        assert.equal((await memory.read(viewer, [item.videoKey])).seenVideoKeys.size, 0);
        await repo.record(viewer, item, [interval(5000)]);
        await repo.record(viewer, item, [interval(5000)]);
        const read = await memory.read(viewer, [item.videoKey, `${item.videoKey}:new-media`]);
        assert.deepEqual([...read.seenVideoKeys], [item.videoKey]);
        assert.equal(read.recentVideoKeys.size, 0, "history alone does not exclude a video");
        const marker = await db.distribution_video_memory.findFirstOrThrow({
          where: { activation_id: activationId, video_key: item.videoKey },
        });
        assert.deepEqual(
          [...(await memory.read(viewer, [item.videoKey], marker.updated_at)).recentVideoKeys],
          [item.videoKey],
        );
        const later = await memory.read(
          viewer,
          [item.videoKey],
          new Date(marker.updated_at.getTime() + 1),
        );
        assert.equal(later.recentVideoKeys.size, 0);
        assert.equal(later.seenVideoKeys.has(item.videoKey), true);
        await assert.rejects(memory.read(viewer, [item.videoKey], new Date(Number.NaN)));
        assert.equal(
          await db.distribution_video_memory.count({
            where: {
              activation_id: activationId,
              video_key: item.videoKey,
            },
          }),
          1,
        );
        // The minimal marker survives removal of this test-owned raw event.
        await db.distribution_video_exposure.delete({ where: { id: item.id } });
        assert.equal(
          (await memory.read(viewer, [item.videoKey])).seenVideoKeys.has(item.videoKey),
          true,
        );
        assert.equal(
          (await memory.read({ ...viewer, measurementAllowed: false }, [item.videoKey])).permitted,
          false,
        );
        assert.equal(
          (await memory.read({ ...viewer, userId: other }, [item.videoKey])).seenVideoKeys.size,
          0,
        );
        const denied = new DistributionVideoMemory(db, activationId, async () => false);
        assert.equal((await denied.read(viewer, [item.videoKey])).permitted, false);
      },
    );

    await t.test("only a closed reliable playback below two seconds is a skip", async () => {
      for (const ms of [0, 1999, 2000]) {
        const item = issued();
        await repo.record(viewer, item, ms ? [interval(ms)] : []);
        assert.equal((await memory.read(viewer, [item.videoKey])).skippedVideoKeys.size, 0);
        await close(item.id);
        assert.equal(
          (await memory.read(viewer, [item.videoKey])).skippedVideoKeys.has(item.videoKey),
          ms === 1999,
        );
        if (ms === 1999) {
          await repo.record(viewer, item, [interval(5000)]);
          const read = await memory.read(viewer, [item.videoKey]);
          assert.equal(read.seenVideoKeys.has(item.videoKey), true);
          assert.equal(read.skippedVideoKeys.has(item.videoKey), false);
        }
      }
      const missing = issued();
      const completedShort = { ...issued(), durationMs: 1000 };
      await repo.record(viewer, completedShort, [interval(1000)]);
      await close(completedShort.id);
      assert.equal(
        (await memory.read(viewer, [completedShort.videoKey])).skippedVideoKeys.size,
        0,
        "finishing a short video is not skipping it",
      );
      await repo.record(viewer, missing, [
        {
          ...interval(1000),
          mediaStartMs: undefined,
          mediaEndMs: undefined,
          playbackRate: undefined,
        },
      ]);
      await close(missing.id);
      assert.equal((await memory.read(viewer, [missing.videoKey])).skippedVideoKeys.size, 0);
    });

    await t.test(
      "reset wins against delayed old observations without deleting measurements",
      async () => {
        const item = issued();
        await repo.record(viewer, item, [interval(5000)]);
        assert.equal(await reset.reset({ userId: actor }), true);
        await repo.record(viewer, item, [interval(6000)]);
        await close(item.id);
        assert.equal((await memory.read(viewer, [item.videoKey])).seenVideoKeys.size, 0);
        assert.equal(
          (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: item.id } }))
            .effective_ms,
          6000,
        );
        for (let i = 0; i < 3; i++) {
          await Promise.all([
            reset.reset({ userId: actor }),
            repo.record(viewer, item, [interval(7000 + i)]),
          ]);
          assert.equal((await memory.read(viewer, [item.videoKey])).seenVideoKeys.size, 0);
        }
        const boundary = await db.distribution_learning_boundary.findUniqueOrThrow({
          where: { visitor_key: `u:${actor}` },
        });
        const fresh = { ...issued(), issuedAt: new Date(boundary.reset_at.getTime() + 1) };
        const clock = new DistributionExposureRepository(
          db,
          activationId,
          async () => true,
          () => new Date(fresh.issuedAt.getTime() + 6000),
        );
        await clock.record(viewer, fresh, [interval(5000)]);
        assert.equal(
          (await memory.read(viewer, [fresh.videoKey])).seenVideoKeys.has(fresh.videoKey),
          true,
        );
      },
    );

    await t.test(
      "claiming a guest honors an earlier account reset and cannot leak to another account",
      async () => {
        const old = issued();
        await repo.record(guestViewer, old, [interval(5000)]);
        await reset.reset({ userId: actor });
        const boundary = await db.distribution_learning_boundary.findUniqueOrThrow({
          where: { visitor_key: `u:${actor}` },
        });
        const fresh = { ...issued(), issuedAt: new Date(boundary.reset_at.getTime() + 1) };
        const clock = new DistributionExposureRepository(
          db,
          activationId,
          async () => true,
          () => new Date(fresh.issuedAt.getTime() + 6000),
        );
        await clock.record(guestViewer, fresh, [interval(5000)]);
        const beforeClaim = await db.distribution_video_memory.findFirstOrThrow({
          where: { activation_id: activationId, video_key: fresh.videoKey },
        });
        const contact = await db.contact_request.create({
          data: {
            user_id: actor,
            visitor_key: guest,
            psychologist_id: professional,
            channel: "whatsapp",
            distribution_confirmed: true,
          },
        });
        await results.record(contact.id);
        const afterClaim = await db.distribution_video_memory.findFirstOrThrow({
          where: { activation_id: activationId, video_key: fresh.videoKey },
        });
        assert.deepEqual(afterClaim.updated_at, beforeClaim.updated_at);
        assert.equal(afterClaim.actor_user_id, actor);
        const read = await memory.read(viewer, [old.videoKey, fresh.videoKey]);
        assert.deepEqual([...read.seenVideoKeys], [fresh.videoKey]);
        assert.equal((await memory.read(guestViewer, [fresh.videoKey])).permitted, false);
        assert.equal(await clock.record(guestViewer, fresh, [interval(5000)]), "not-permitted");
        assert.equal(await reset.reset({ visitorId: guest, sessionId }), false);
        const foreignContact = await db.contact_request.create({
          data: {
            user_id: other,
            visitor_key: guest,
            psychologist_id: professional,
            channel: "whatsapp",
            distribution_confirmed: true,
          },
        });
        await results.record(foreignContact.id);
        assert.equal(
          (await memory.read({ ...viewer, userId: other }, [fresh.videoKey])).seenVideoKeys.size,
          0,
        );
        await reset.reset({ userId: actor });
        assert.equal((await memory.read(viewer, [fresh.videoKey])).seenVideoKeys.size, 0);
        assert.equal(
          await db.distribution_contact_result.count({
            where: {
              activation_id: activationId,
              actor_user_id: actor,
            },
          }),
          1,
        );
      },
    );
    await t.test("a claim racing reset cannot restore pre-reset guest learning", async () => {
      for (const visitor of racingGuests) {
        const item = issued();
        const anonymous = { ...guestViewer, visitorKey: visitor };
        await repo.record(anonymous, item, [interval(5000)]);
        const contact = await db.contact_request.create({
          data: {
            user_id: other,
            visitor_key: visitor,
            psychologist_id: professional,
            channel: "whatsapp",
            distribution_confirmed: true,
          },
        });
        const [accepted] = await Promise.all([
          reset.reset({ userId: other }),
          results.record(contact.id),
        ]);
        assert.equal(accepted, true);
        assert.equal(
          (await memory.read({ ...viewer, userId: other }, [item.videoKey])).seenVideoKeys.size,
          0,
        );
        assert.equal((await memory.read(anonymous, [item.videoKey])).permitted, false);
      }
      await db.user.delete({ where: { id: other } });
      assert.equal(
        await db.distribution_learning_boundary.count({
          where: {
            visitor_key: { in: racingGuests.map((visitor) => `v:${visitor}`) },
          },
        }),
        0,
      );
      assert.equal(
        await db.distribution_video_memory.count({ where: { actor_user_id: other } }),
        0,
      );
    });
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.contact_request.deleteMany({ where: { user_id: { in: [actor, other] } } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.delete({ where: { id: activationId } });
    await db.distribution_learning_boundary.deleteMany({
      where: { visitor_key: { in: [`u:${actor}`, `u:${other}`, `v:${guest}`] } },
    });
    await db.visitor_session.deleteMany({ where: { visitor_id: guest } });
    await db.user.deleteMany({ where: { id: { in: [actor, other, professional] } } });
    await db.$disconnect();
  }
});
