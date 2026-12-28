import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionExposureRepository } from "./exposure-repository";
import { DistributionQuickSkipMonitoring } from "./quick-skip-repository";

test("quick skip diagnostics use reliable closures and comparable distinct visitors", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activation = randomUUID();
  const professional = randomUUID();
  const peer = randomUUID();
  const account = randomUUID();
  const ownVisitors = Array.from({ length: 30 }, () => `v:${randomUUID()}`);
  const peerVisitors = Array.from({ length: 30 }, () => `v:${randomUUID()}`);
  const now = new Date();
  const issued = new Date(now.getTime() - 60000);
  const closed = new Date(now.getTime() - 10000);
  const monitor = new DistributionQuickSkipMonitoring(db, activation, () => now);
  const exposure = (target: boolean, i: number) => {
    const skipped = i < (target ? 40 : 20);
    return {
      id: randomUUID(),
      activation_id: activation,
      professional_id: target ? professional : peer,
      visitor_key: (target ? ownVisitors : peerVisitors)[i % 30],
      video_key: randomUUID(),
      context_key: "home:qa",
      issued_at: issued,
      effective_ms: skipped ? 1000 : 5000,
      qualified: !skipped,
      duration_ms: 10000,
      unique_watched_ms: skipped ? 1000 : 5000,
      retention_effective_ms: skipped ? 1000 : 5000,
      retention_tier: skipped ? 0 : 50,
      closed_at: closed,
      playback_reliable: true,
    };
  };
  const own = Array.from({ length: 100 }, (_, i) => exposure(true, i));
  const peers = Array.from({ length: 100 }, (_, i) => exposure(false, i));
  try {
    for (const id of [professional, peer, account])
      await db.user.create({
        data: { id, name: "QA quick skip", email: `${id}@example.invalid`, role: "psicologo" },
      });
    await db.distribution_activation.create({
      data: { id: activation, activated_at: new Date(now.getTime() - 31 * 86400000) },
    });
    await db.distribution_video_exposure.createMany({ data: [...own.slice(0, 99), ...peers] });
    await t.test(
      "99 passages are insufficient; 100 and exactly twice the reference are flagged",
      async () => {
        assert.equal((await monitor.read(professional))?.status, "insufficient_data");
        await db.distribution_video_exposure.create({ data: own[99] });
        const result = await monitor.read(professional);
        assert.equal(result?.status, "frequent_quick_skips");
        assert.equal(result?.expectedSkips, 20);
        assert.equal(result?.visitors, 30);
        assert.equal(result?.skips, 40);
        assert.equal(JSON.stringify(result).includes(ownVisitors[0]), false);
      },
    );
    await t.test("proven guest aliases do not inflate the 30-visitor threshold", async () => {
      await db.distribution_visitor_claim.createMany({
        data: ownVisitors.slice(0, 2).map((visitor_key) => ({ visitor_key, user_id: account })),
      });
      assert.equal((await monitor.read(professional))?.visitors, 29);
      assert.equal((await monitor.read(professional))?.status, "insufficient_data");
      await db.distribution_visitor_claim.deleteMany({ where: { user_id: account } });
    });
    await t.test(
      "old, unclosed, unknown, failed, unmeasured and unrelated passages are excluded",
      async () => {
        const invalid = [
          { issued_at: new Date(now.getTime() - 31 * 86400000) },
          { closed_at: null },
          { playback_reliable: null },
          { playback_reliable: false },
          { retention_effective_ms: 0 },
          { unique_watched_ms: 0 },
          { duration_ms: null, unique_watched_ms: null },
          { context_key: "community:unmatched" },
          { closed_at: new Date(now.getTime() + 1000) },
        ];
        for (const patch of invalid)
          await db.distribution_video_exposure.create({ data: { ...exposure(true, 0), ...patch } });
        const before = await db.distribution_video_exposure.count({
          where: { activation_id: activation },
        });
        const result = await monitor.read(professional);
        assert.equal(result?.passages, 100);
        assert.equal(result?.skips, 40);
        assert.equal(
          await db.distribution_video_exposure.count({ where: { activation_id: activation } }),
          before,
        );
      },
    );
    await t.test("two seconds and a completed short video are not quick skips", async () => {
      await db.distribution_video_exposure.update({
        where: { id: own[0].id },
        data: { unique_watched_ms: 2000, retention_effective_ms: 2000 },
      });
      await db.distribution_video_exposure.update({
        where: { id: own[1].id },
        data: { duration_ms: 1000, unique_watched_ms: 1000 },
      });
      const result = await monitor.read(professional);
      assert.equal(result?.skips, 38);
      assert.equal(result?.status, "not_flagged");
    });
    await t.test("missing or deleted peers cannot manufacture a reference", async () => {
      await db.user.update({ where: { id: peer }, data: { deleted: true } });
      assert.equal((await monitor.read(professional))?.status, "insufficient_data");
      await db.user.update({ where: { id: peer }, data: { deleted: false } });
      assert.equal(await monitor.read(randomUUID()), null);
    });
    await t.test(
      "closure is owned, idempotent and cannot upgrade unreliable legacy evidence",
      async () => {
        const writer = new DistributionExposureRepository(
          db,
          activation,
          async () => true,
          () => now,
        );
        const visitorKey = randomUUID();
        const viewer = { userId: null, visitorKey, measurementAllowed: true };
        const id = randomUUID();
        await writer.record(
          viewer,
          {
            id,
            professionalId: professional,
            videoKey: id,
            contextKey: "post:writer",
            issuedAt: issued,
            durationMs: 10000,
          },
          [
            {
              startMs: 0,
              endMs: 1000,
              mediaStartMs: 0,
              mediaEndMs: 1000,
              playbackRate: 1,
              visibleFraction: 0.8,
              playing: true,
              buffering: false,
              documentVisible: true,
            },
          ],
        );
        assert.equal(await writer.finish({ ...viewer, visitorKey: randomUUID() }, id, true), false);
        assert.equal(await writer.finish(viewer, id, true), true);
        const first = await db.distribution_video_exposure.findUniqueOrThrow({ where: { id } });
        assert.equal(first.playback_reliable, true);
        assert.equal(first.closed_at?.getTime(), now.getTime());
        await writer.finish(viewer, id, true);
        assert.equal(
          (
            await db.distribution_video_exposure.findUniqueOrThrow({ where: { id } })
          ).closed_at?.getTime(),
          now.getTime(),
        );
        await writer.finish(viewer, id, false);
        await writer.finish(viewer, id, true);
        assert.equal(
          (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id } }))
            .playback_reliable,
          false,
        );
        await db.distribution_video_exposure.update({
          where: { id },
          data: { closed_at: null, playback_reliable: null },
        });
        await writer.finish(viewer, id);
        await writer.finish(viewer, id, true);
        assert.equal(
          (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id } }))
            .playback_reliable,
          false,
        );
      },
    );
  } finally {
    await db.distribution_video_memory.deleteMany({ where: { activation_id: activation } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activation } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.user.deleteMany({ where: { id: { in: [professional, peer, account] } } });
    await db.$disconnect();
  }
});
