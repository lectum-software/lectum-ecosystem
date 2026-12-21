import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionExposureRepository } from "./exposure-repository";
import { DistributionRetentionEvidence } from "./retention-evidence-repository";

test("retention cohorts use real qualified evidence without candidate leakage", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const [activationId, otherActivation, professional, otherProfessional, actor] = Array.from(
    { length: 5 },
    () => randomUUID(),
  );
  const now = new Date();
  const from = new Date(now.getTime() - 120_000);
  const until = new Date(now.getTime() - 20_000);
  const issuedAt = new Date(now.getTime() - 60_000);
  const contextKey = "home:retention-integration";
  const input = {
    professionalId: professional,
    contextKey,
    videoKeys: ["a", "b", "legacy", "zero", "new"],
    from,
    until,
  };
  const evidence = new DistributionRetentionEvidence(db, activationId);
  const writer = (id: string = activationId) =>
    new DistributionExposureRepository(
      db,
      id,
      async () => true,
      () => now,
    );
  const viewer = { userId: actor, visitorKey: null, measurementAllowed: true };
  const record = async (
    videoKey: string,
    options: {
      professionalId?: string;
      contextKey?: string;
      issuedAt?: Date;
      durationMs?: number;
      effectiveMs?: number;
      legacy?: boolean;
      activationId?: string;
    } = {},
  ) => {
    const issued = {
      id: randomUUID(),
      professionalId: options.professionalId ?? professional,
      contextKey: options.contextKey ?? contextKey,
      videoKey,
      issuedAt: options.issuedAt ?? issuedAt,
      durationMs: options.durationMs ?? 20000,
    };
    const interval = {
      startMs: 0,
      endMs: options.effectiveMs ?? 5000,
      visibleFraction: 0.8,
      playing: true,
      buffering: false,
      documentVisible: true,
      ...(!options.legacy
        ? { mediaStartMs: 0, mediaEndMs: options.effectiveMs ?? 5000, playbackRate: 1 }
        : {}),
    };
    const storage = writer(options.activationId);
    assert.equal(await storage.record(viewer, issued, [interval]), "created");
    return { issued, interval, storage };
  };
  try {
    assert.equal(await evidence.read(input), null);
    for (const id of [professional, otherProfessional, actor])
      await db.user.create({
        data: {
          id,
          name: "Retention cohort QA",
          email: `${id}@example.invalid`,
          role: id === actor ? "paciente" : "psicologo",
        },
      });
    for (const id of [activationId, otherActivation])
      await db.distribution_activation.create({
        data: {
          id,
          activated_at: new Date(now.getTime() - 600_000),
        },
      });
    const first = await record("a");
    const upgraded = { ...first.interval, endMs: 10000, mediaEndMs: 10000 };
    await Promise.all(
      Array.from({ length: 4 }, () => first.storage.record(viewer, first.issued, [upgraded])),
    );
    await first.storage.record(viewer, first.issued, [first.interval]);
    await record("b", { effectiveMs: 20000 });
    await record("legacy", { legacy: true });
    await record("zero", { durationMs: 100000 });
    await record("reference", { professionalId: otherProfessional });
    await record("reference-own", { effectiveMs: 20000 });
    await record("reference-legacy", { legacy: true });
    await record("a", { contextKey: "community:retention-integration" });
    await record("a", { activationId: otherActivation });
    await record("a", { effectiveMs: 4999 });
    await record("a", { issuedAt: new Date(from.getTime() - 1) });
    await record("a", { issuedAt: until });
    // Corrupt historical input tests reader isolation without bypassing writer ownership.
    const source = await db.distribution_video_exposure.findUniqueOrThrow({
      where: { id: first.issued.id },
    });
    await db.distribution_video_exposure.create({
      data: {
        ...source,
        id: randomUUID(),
        professional_id: otherProfessional,
      },
    });

    await t.test(
      "highest tier is exclusive and retries do not multiply opportunities",
      async () => {
        const result = (await evidence.read(input))!;
        const a = result.videos.get("a")!;
        assert.equal(a.qualifiedOpportunities, 1);
        assert.equal(a.measuredOpportunities, 1);
        assert.deepEqual(a.tiers, { 0: 0, 25: 0, 50: 1, 75: 0, 100: 0 });
        assert.equal(a.uniqueWatchedMs, 10000);
        assert.equal(a.effectiveMs, 10000);
        assert.equal(a.durationMs, 20000);
        assert.equal(result.videos.get("b")!.tiers[100], 1);
      },
    );
    await t.test("legacy, measured zero and no opportunity are distinguishable", async () => {
      const result = (await evidence.read(input))!;
      assert.equal(result.videos.get("legacy")!.unknownOpportunities, 1);
      assert.equal(result.videos.get("legacy")!.measuredOpportunities, 0);
      assert.equal(result.videos.get("legacy")!.durationMs, 0);
      assert.equal(result.videos.get("zero")!.measuredOpportunities, 1);
      assert.equal(result.videos.get("zero")!.tiers[0], 1);
      assert.equal(result.videos.get("new")!.qualifiedOpportunities, 0);
      assert.equal(result.videos.get("new")!.measuredOpportunities, 0);
    });
    await t.test("independent baseline excludes every candidate across authors", async () => {
      const result = (await evidence.read(input))!;
      assert.equal(result.reference.qualifiedOpportunities, 3);
      assert.equal(result.reference.measuredOpportunities, 2);
      assert.equal(result.reference.unknownOpportunities, 1);
      assert.deepEqual(result.reference.tiers, { 0: 0, 25: 1, 50: 0, 75: 0, 100: 1 });
      assert.equal(result.reference.uniqueWatchedMs, 25000);
      assert.equal(result.reference.durationMs, 40000);
    });
    await t.test("window is inclusive at start and exclusive at end", async () => {
      await record("a", { issuedAt: from });
      assert.equal((await evidence.read(input))!.videos.get("a")!.qualifiedOpportunities, 2);
      const empty = (await evidence.read({ ...input, contextKey: "empty" }))!;
      assert.equal(empty.reference.measuredOpportunities, 0);
      assert.equal(empty.reference.qualifiedOpportunities, 0);
    });
    await t.test("limits and invalid periods fail before data is read", async () => {
      for (const change of [
        { videoKeys: [] },
        { videoKeys: Array(101).fill("a") },
        { videoKeys: [""] },
        { contextKey: "" },
        { professionalId: "" },
        { from: until },
        { from: new Date(NaN) },
      ])
        await assert.rejects(evidence.read({ ...input, ...change }));
      const deduped = (await evidence.read({ ...input, videoKeys: ["a", "a"] }))!;
      assert.equal(deduped.videos.size, 1);
    });
  } finally {
    await db.distribution_video_exposure.deleteMany({
      where: { activation_id: { in: [activationId, otherActivation] } },
    });
    await db.distribution_activation.deleteMany({
      where: { id: { in: [activationId, otherActivation] } },
    });
    await db.user.deleteMany({ where: { id: { in: [professional, otherProfessional, actor] } } });
    await db.$disconnect();
  }
});
