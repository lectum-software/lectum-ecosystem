import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionPerformanceHistory } from "./performance-history-repository";
import { DistributionPerformanceSnapshots } from "./performance-snapshot-repository";

test("historical reader validates persisted coverage and never adds overlapping raw evidence", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const professionals = [randomUUID(), randomUUID()];
  const [professional, other] = professionals;
  const from = new Date("2026-01-02T00:00:00Z");
  const second = new Date("2026-01-03T00:00:00Z");
  const until = new Date("2026-01-04T00:00:00Z");
  const input = {
    professionalId: professional,
    contextKey: "home",
    videoKeys: ["a", "new"],
    from,
    until,
  };
  const snapshots = new DistributionPerformanceSnapshots(db, activationId);
  const read = (query = input) => new DistributionPerformanceHistory(db, activationId).read(query);
  const exposure = (owner: string, video: string, context: string, day = from) =>
    db.distribution_video_exposure.create({
      data: {
        id: randomUUID(),
        activation_id: activationId,
        professional_id: owner,
        visitor_key: `v:${randomUUID()}`,
        video_key: video,
        context_key: context,
        issued_at: day,
        qualified: true,
        effective_ms: 15000,
        duration_ms: 20000,
        unique_watched_ms: 15000,
        retention_effective_ms: 15000,
        retention_tier: 75,
      },
    });
  const where = { activation_id_day: { activation_id: activationId, day: from } };
  try {
    assert.equal(await read(), null);
    for (const id of professionals)
      await db.user.create({ data: { id, name: "History QA", email: `${id}@example.invalid` } });
    await db.distribution_activation.create({ data: { id: activationId, activated_at: from } });
    await exposure(professional, "a", "home");
    await exposure(professional, "a", "home", second);
    await exposure(other, "reference", "home");
    await exposure(other, "a", "home");
    await exposure(professional, "a", "community:other");
    await t.test("a missing day yields incomplete coverage, never partial scores", async () => {
      await snapshots.capture(from);
      const result = await read();
      assert.equal(result?.status, "incomplete");
      if (result?.status !== "incomplete") throw new Error("Expected missing coverage");
      assert.deepEqual(result.missingDays, [second]);
      assert.equal("videos" in result, false);
      assert.equal(result.provisional, true);
    });
    await t.test("daily counts combine once and keep the reference independent", async () => {
      await snapshots.capture(second);
      const result = await read();
      if (result?.status !== "complete") throw new Error("Expected complete coverage");
      assert.equal(result.coverage.length, 2);
      assert.equal(result.videos.get("a")!.conversion.opportunities, 2);
      assert.equal(result.videos.get("new")!.conversion.opportunities, 0);
      assert.equal(result.reference.conversion.opportunities, 1);
      assert.deepEqual(result.videos.get("a")!.playback, {
        measuredOpportunities: 2,
        effectiveMs: 30000,
        retentionEffectiveMs: 30000,
        uniqueWatchedMs: 30000,
        durationMs: 40000,
        watchedFractionPpm: 1500000,
      });
      assert.equal(result.provisional, true);
      assert.equal(
        await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
        5,
      );
    });
    await t.test("an explicitly captured empty day is known zero", async () => {
      await snapshots.capture(until);
      const result = await read({ ...input, from: until, until: new Date("2026-01-05T00:00:00Z") });
      if (result?.status !== "complete") throw new Error("Expected empty coverage");
      assert.equal(result.videos.get("a")!.conversion.opportunities, 0);
      assert.equal(result.coverage.length, 1);
      assert.equal(result.reference.conversion.opportunities, 0);
    });
    await t.test("malformed format, duplicate groups and overflow fail closed", async () => {
      const valid = await db.distribution_performance_snapshot.findUniqueOrThrow({ where });
      const rows = valid.metrics as unknown as { totals: Record<string, number> }[];
      try {
        await db.distribution_performance_snapshot.update({ where, data: { format_version: 99 } });
        await assert.rejects(read(), /Unsupported/);
        await db.distribution_performance_snapshot.update({
          where,
          data: { format_version: 1, metrics: [...rows, rows[0]] },
        });
        await assert.rejects(read(), /Duplicate/);
        await db.distribution_performance_snapshot.update({
          where,
          data: { metrics: [{ ...rows[0], totals: { ...rows[0].totals, opportunities: -1 } }] },
        });
        await assert.rejects(read());
        const oversized = rows.map((row) => ({
          ...row,
          totals: { ...row.totals, effectiveMs: Number.MAX_SAFE_INTEGER },
        }));
        await db.distribution_performance_snapshot.update({ where, data: { metrics: oversized } });
        await assert.rejects(read(), /overflow/);
      } finally {
        await db.distribution_performance_snapshot.update({
          where,
          data: {
            format_version: valid.format_version,
            metrics: valid.metrics!,
          },
        });
      }
    });
    await t.test(
      "invalid ranges fail before reading and pre-activation days are known empty",
      async () => {
        for (const query of [
          { ...input, from: new Date(NaN) },
          { ...input, from: new Date(from.getTime() + 1) },
          { ...input, until: from },
          { ...input, until: new Date("2026-03-01T00:00:00Z") },
          { ...input, videoKeys: [] },
        ])
          await assert.rejects(read(query));
        const result = await read({
          ...input,
          from: new Date("2026-01-01T00:00:00Z"),
          until: from,
        });
        if (result?.status !== "complete") throw new Error("Expected pre-activation zero");
        assert.equal(result.coverage.length, 0);
        assert.equal(result.videos.get("a")!.conversion.opportunities, 0);
      },
    );
    await t.test(
      "a fresh reader retrieves stored summaries independently of source rows",
      async () => {
        const previous = await read();
        // Exact test-owned activation only; this is not an application cleanup path.
        await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
        assert.deepEqual(await read(), previous);
      },
    );
  } finally {
    await db.distribution_performance_snapshot.deleteMany({
      where: { activation_id: activationId },
    });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: professionals } } });
    await db.$disconnect();
  }
});
