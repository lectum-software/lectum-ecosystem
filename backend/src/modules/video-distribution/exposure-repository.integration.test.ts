import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import type { DistributionViewer } from "./contacted-professionals-repository";
import type { PlaybackInterval } from "./exposure-policy";
import { DistributionExposureRepository } from "./exposure-repository";

test("qualified exposure storage is durable, concurrent, permission-gated and context-bound", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const [professional, actor, otherActor] = Array.from({ length: 3 }, () => randomUUID());
  const guest = randomUUID();
  const now = new Date();
  const issuedAt = new Date(now.getTime() - 60_000);
  const repo = new DistributionExposureRepository(
    db,
    activationId,
    async () => true,
    () => now,
  );
  const viewer: DistributionViewer = { userId: actor, visitorKey: guest, measurementAllowed: true };
  const issued = {
    id: randomUUID(),
    professionalId: professional,
    videoKey: `video:${randomUUID()}`,
    contextKey: "community:feed:theme-test",
    issuedAt,
  };
  const interval = (endMs: number, extra: Partial<PlaybackInterval> = {}): PlaybackInterval => ({
    startMs: 0,
    endMs,
    visibleFraction: 0.8,
    playing: true,
    buffering: false,
    documentVisible: true,
    ...extra,
  });
  const counts = () => repo.qualifiedCounts(professional, issued.contextKey, [issued.videoKey]);
  try {
    for (const id of [professional, actor, otherActor])
      await db.user.create({
        data: {
          id,
          name: "Exposure QA",
          email: `${id}@example.invalid`,
          role: id === professional ? "psicologo" : "paciente",
        },
      });
    assert.equal(await repo.record(viewer, issued, [interval(5000)]), "disabled");
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: new Date(issuedAt.getTime() - 1000) },
    });
    assert.equal(
      await repo.record({ ...viewer, measurementAllowed: false }, issued, [interval(5000)]),
      "not-permitted",
    );
    const denied = new DistributionExposureRepository(
      db,
      activationId,
      async () => false,
      () => now,
    );
    assert.equal(await denied.record(viewer, issued, [interval(5000)]), "not-permitted");
    assert.equal(await repo.record({ ...viewer, userId: professional }, issued, []), "self-view");
    assert.equal(await repo.record(viewer, { ...issued, issuedAt: new Date(0) }, []), "historical");
    assert.equal(await repo.record(viewer, issued, [interval(4999)]), "created");
    assert.equal((await counts()).size, 0);
    await Promise.all(
      Array.from({ length: 8 }, () => repo.record(viewer, issued, [interval(5000)])),
    );
    assert.equal((await counts()).get(issued.videoKey), 1);
    assert.equal(
      await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
      1,
    );
    assert.equal(await repo.record(viewer, issued, [interval(1000)]), "unchanged");
    assert.equal(await repo.record(viewer, issued, [interval(5000), interval(5000)]), "unchanged");
    assert.equal(await repo.record(viewer, issued, [interval(6000)]), "updated");
    assert.equal((await counts()).get(issued.videoKey), 1);
    assert.equal(
      await repo.record({ ...viewer, userId: otherActor }, issued, [interval(6000)]),
      "conflict",
    );
    for (const changed of [
      { videoKey: "other" },
      { contextKey: "other" },
      { issuedAt: new Date(issuedAt.getTime() + 1) },
    ])
      assert.equal(
        await repo.record(viewer, { ...issued, ...changed }, [interval(6000)]),
        "conflict",
      );
    const hidden = { ...issued, id: randomUUID(), videoKey: "hidden" };
    await repo.record(viewer, hidden, [
      interval(20_000, { documentVisible: false }),
      interval(20_000, { buffering: true }),
      interval(20_000, { playing: false }),
      interval(20_000, { visibleFraction: 0.79 }),
    ]);
    assert.equal(
      (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: hidden.id } }))
        .effective_ms,
      0,
    );
    const otherContext = { ...issued, id: randomUUID(), contextKey: "community:reels:theme-test" };
    await repo.record(viewer, otherContext, [interval(5000)]);
    assert.equal((await counts()).get(issued.videoKey), 1);
    assert.equal(
      (await repo.qualifiedCounts(otherActor, issued.contextKey, [issued.videoKey])).size,
      0,
    );
    const guestViewer = { userId: null, visitorKey: guest, measurementAllowed: true };
    const guestIssued = { ...issued, id: randomUUID() };
    assert.equal(await repo.record(guestViewer, guestIssued, [interval(5000)]), "created");
    await db.distribution_visitor_claim.create({
      data: { visitor_key: `v:${guest}`, user_id: actor },
    });
    assert.equal(await repo.record(guestViewer, guestIssued, [interval(6000)]), "not-permitted");
    await assert.rejects(repo.record(viewer, issued, [interval(60_001)]));
    await assert.rejects(
      repo.record(viewer, { ...issued, issuedAt: new Date(now.getTime() + 1) }, []),
    );
    await assert.rejects(
      repo.qualifiedCounts(professional, issued.contextKey, Array(101).fill("v")),
    );
    const fresh = new DistributionExposureRepository(
      db,
      activationId,
      async () => true,
      () => now,
    );
    const retained = { ...issued, id: randomUUID(), durationMs: 20000 };
    const media = (endMs: number) => ({
      ...interval(endMs),
      mediaStartMs: 0,
      mediaEndMs: endMs,
      playbackRate: 1,
    });
    assert.equal(await repo.record(viewer, retained, []), "created");
    await Promise.all(
      [5000, 10000, 15000, 20000, 5000].map((ms) => repo.record(viewer, retained, [media(ms)])),
    );
    const stored = await db.distribution_video_exposure.findUniqueOrThrow({
      where: { id: retained.id },
    });
    assert.equal(stored.duration_ms, 20000);
    assert.equal(stored.unique_watched_ms, 20000);
    assert.equal(stored.retention_effective_ms, 20000);
    assert.equal(stored.retention_tier, 100);
    assert.equal(stored.effective_ms, 20000);
    assert.equal(await repo.record(viewer, retained, [media(5000)]), "unchanged");
    await repo.record(viewer, retained, [interval(25000)]);
    assert.equal(
      (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: retained.id } }))
        .retention_tier,
      100,
    );
    assert.equal(
      await repo.record({ ...viewer, measurementAllowed: false }, retained, [media(20000)]),
      "not-permitted",
    );
    assert.equal(
      await repo.record({ ...viewer, userId: otherActor }, retained, [media(20000)]),
      "conflict",
    );
    assert.equal(
      await repo.record(viewer, { ...retained, durationMs: 30000 }, [media(20000)]),
      "conflict",
    );
    await assert.rejects(repo.record(viewer, retained, [media(20001)]));
    assert.equal(
      (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: issued.id } }))
        .retention_tier,
      null,
    );
    assert.equal(
      (await fresh.qualifiedCounts(professional, issued.contextKey, [issued.videoKey])).get(
        issued.videoKey,
      ),
      3,
    );
    await db.user.update({ where: { id: professional }, data: { active: false } });
    assert.equal(await repo.record(viewer, issued, [interval(7000)]), "unavailable");
  } finally {
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: [professional, actor, otherActor] } } });
    await db.$disconnect();
  }
});
