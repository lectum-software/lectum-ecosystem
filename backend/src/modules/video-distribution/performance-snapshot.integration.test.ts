import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionContactResults } from "./contact-results-repository";
import { DistributionPerformanceEvidence } from "./performance-evidence-repository";
import { DistributionPerformanceSnapshots } from "./performance-snapshot-repository";

test("daily snapshots persist bounded, repeatable evidence without deleting events", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const professional = randomUUID();
  const actor = randomUUID();
  const day = new Date("2026-01-02T00:00:00Z");
  const before = new Date(day.getTime() - 1);
  const after = new Date(day.getTime() + 86_400_000);
  const service = new DistributionPerformanceSnapshots(db, activationId);
  const ledger = new DistributionContactResults(db, activationId, async () => true);
  const exposure = (overrides: Record<string, unknown> = {}) =>
    db.distribution_video_exposure.create({
      data: {
        id: randomUUID(),
        activation_id: activationId,
        professional_id: professional,
        actor_user_id: actor,
        visitor_key: `v:${randomUUID()}`,
        video_key: "video-a",
        context_key: "home",
        issued_at: day,
        qualified: true,
        effective_ms: 15000,
        duration_ms: 20000,
        unique_watched_ms: 15000,
        retention_effective_ms: 15000,
        retention_tier: 75,
        ...overrides,
      },
    });
  const totals = (snapshot: { metrics: unknown }, context = "home") => {
    const rows = snapshot.metrics as {
      professional_id: string;
      video_key: string;
      context_key: string;
      totals: Record<string, number>;
    }[];
    return rows.find((row) => row.context_key === context)!.totals;
  };
  try {
    assert.equal(await service.capture(day), null);
    for (const id of [professional, actor])
      await db.user.create({ data: { id, name: "Snapshot QA", email: `${id}@example.invalid` } });
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: before },
    });
    const row = await exposure();
    await exposure({
      qualified: false,
      effective_ms: 1000,
      duration_ms: null,
      unique_watched_ms: null,
      retention_effective_ms: null,
      retention_tier: null,
    });
    for (const action of ["useful", "save", "share", "favoriteProfessional"])
      await db.distribution_video_action.create({
        data: {
          exposure_id: row.id,
          action,
          source_key: randomUUID(),
          occurred_at: after,
        },
      });
    for (let i = 0; i < 2; i++)
      await db.distribution_profile_entry.create({
        data: {
          id: randomUUID(),
          exposure_id: row.id,
          occurred_at: after,
        },
      });
    for (let i = 0; i < 2; i++) {
      const c = await db.contact_request.create({
        data: {
          psychologist_id: professional,
          visitor_key: row.visitor_key.slice(2),
          distribution_confirmed: true,
          distribution_exposure_id: row.id,
          createdAt: new Date(after.getTime() + i),
          channel: "whatsapp",
        },
      });
      await ledger.record(c.id);
    }
    await t.test(
      "same-day evidence preserves actions, unique results and playback metrics",
      async () => {
        const snapshot = (await service.capture(day))!;
        assert.deepEqual(totals(snapshot), {
          deliveries: 2,
          qualified: 1,
          opportunities: 1,
          conversions: 1,
          visits: 1,
          useful: 1,
          saves: 1,
          shares: 1,
          favorites: 1,
          measured: 1,
          tier25: 0,
          tier50: 0,
          tier75: 1,
          tier100: 0,
          playbackMeasured: 1,
          effectiveMs: 16000,
          retentionEffectiveMs: 15000,
          uniqueWatchedMs: 15000,
          durationMs: 20000,
          watchedFractionPpm: 750000,
        });
        const raw = (await new DistributionPerformanceEvidence(db, activationId).read({
          professionalId: professional,
          contextKey: "home",
          videoKeys: ["video-a"],
          from: day,
          until: new Date(),
        }))!.videos.get("video-a")!;
        assert.equal(totals(snapshot).opportunities, raw.conversion.opportunities);
        assert.equal(totals(snapshot).conversions, raw.conversion.conversions);
        assert.equal(totals(snapshot).qualified, raw.qualifiedOpportunities);
        const encoded = JSON.stringify(snapshot.metrics);
        for (const secret of [actor, row.id, row.visitor_key])
          assert.equal(encoded.includes(secret), false);
      },
    );
    await t.test("reprocessing replaces counts and incorporates late evidence", async () => {
      const first = (await service.capture(day))!;
      assert.deepEqual((await service.capture(day))!.metrics, first.metrics);
      await exposure({
        effective_ms: 20000,
        unique_watched_ms: 20000,
        retention_effective_ms: 20000,
        retention_tier: 100,
      });
      const next = (await service.capture(day))!;
      assert.equal(totals(next).deliveries, 3);
      assert.equal(totals(next).conversions, 1);
      assert.equal(totals(next).watchedFractionPpm, 1750000);
      assert.equal(
        await db.distribution_performance_snapshot.count({
          where: { activation_id: activationId },
        }),
        1,
      );
    });
    await t.test("UTC bounds and contexts isolate groups; empty days are explicit", async () => {
      await exposure({ issued_at: before, context_key: "outside" });
      await exposure({ issued_at: after, context_key: "outside" });
      await exposure({ context_key: "community:qa" });
      const snapshot = (await service.capture(day))!;
      assert.equal((snapshot.metrics as unknown[]).length, 2);
      assert.equal(totals(snapshot, "community:qa").opportunities, 1);
      const empty = (await service.capture(new Date("2026-01-04T00:00:00Z")))!;
      assert.deepEqual(empty.metrics, []);
    });
    await t.test("invalid or incomplete days cannot overwrite a saved snapshot", async () => {
      const previous = (await service.capture(day))!;
      for (const invalid of [
        new Date(NaN),
        new Date(day.getTime() + 1),
        new Date("2099-01-01T00:00:00Z"),
      ])
        await assert.rejects(service.capture(invalid));
      const stored = await db.distribution_performance_snapshot.findUniqueOrThrow({
        where: { activation_id_day: { activation_id: activationId, day } },
      });
      assert.deepEqual(stored.metrics, previous.metrics);
    });
    await t.test("failed validation rolls back the entire replacement", async () => {
      const previous = (await service.capture(day))!;
      await db.distribution_video_exposure.createMany({
        data: Array.from({ length: 10001 }, (_, index) => ({
          id: randomUUID(),
          activation_id: activationId,
          professional_id: professional,
          visitor_key: `v:${randomUUID()}`,
          video_key: `limit-${index}`,
          context_key: "limit",
          issued_at: day,
        })),
      });
      try {
        await assert.rejects(service.capture(day), /exceeds safe limit/);
        const stored = await db.distribution_performance_snapshot.findUniqueOrThrow({
          where: { activation_id_day: { activation_id: activationId, day } },
        });
        assert.deepEqual(stored, previous);
      } finally {
        await db.distribution_video_exposure.deleteMany({
          where: { activation_id: activationId, context_key: "limit" },
        });
      }
    });
    await t.test("concurrent captures never add duplicate evidence", async () => {
      const expected = (await service.capture(day))!;
      const attempts = await Promise.allSettled([service.capture(day), service.capture(day)]);
      assert.ok(attempts.some((attempt) => attempt.status === "fulfilled"));
      for (const attempt of attempts)
        if (attempt.status === "rejected") assert.equal(attempt.reason.code, "P2034");
      assert.deepEqual((await service.capture(day))!.metrics, expected.metrics);
    });
    await t.test(
      "soft-deleted visitors are excluded on refresh without removing source data",
      async () => {
        await db.user.update({ where: { id: actor }, data: { deleted: true } });
        assert.deepEqual((await service.capture(day))!.metrics, []);
        assert.equal(
          await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
          6,
        );
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          1,
        );
      },
    );
  } finally {
    await db.distribution_performance_snapshot.deleteMany({
      where: { activation_id: activationId },
    });
    await db.contact_request.deleteMany({ where: { psychologist_id: professional } });
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: [professional, actor] } } });
    await db.$disconnect();
  }
});
