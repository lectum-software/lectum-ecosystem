import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionContactResults } from "./contact-results-repository";
import {
  DistributionPerformanceEvidence,
  MAX_PERFORMANCE_CANDIDATES,
} from "./performance-evidence-repository";
import { auxiliaryInterestRate } from "./video-interest-policy";
import { rankVideosByPerformance } from "./video-ranking-policy";

test("joint performance evidence reads real PostgreSQL without multiplying deliveries", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const [activationId, otherActivation, professionalId, otherProfessional, actor] = Array.from(
    { length: 5 },
    () => randomUUID(),
  );
  const from = new Date(Date.now() - 120_000);
  const issuedAt = new Date(from.getTime() + 10_000);
  const contactAt = new Date(from.getTime() + 20_000);
  const until = new Date(from.getTime() + 60_000);
  const evidence = new DistributionPerformanceEvidence(db, activationId);
  const ledger = new DistributionContactResults(db, activationId, async () => true);
  const input = (contextKey: string, videoKeys = ["a", "b", "new"]) => ({
    professionalId,
    contextKey,
    videoKeys,
    from,
    until,
  });
  const exposure = (
    contextKey: string,
    videoKey: string,
    options: {
      qualified?: boolean;
      tier?: number;
      actorId?: string;
      professionalId?: string;
      activationId?: string;
      issuedAt?: Date;
      visitorKey?: string;
    } = {},
  ) =>
    db.distribution_video_exposure.create({
      data: {
        id: randomUUID(),
        activation_id: options.activationId ?? activationId,
        professional_id: options.professionalId ?? professionalId,
        visitor_key: options.visitorKey ?? `v:${randomUUID()}`,
        actor_user_id: options.actorId,
        video_key: videoKey,
        context_key: contextKey,
        issued_at: options.issuedAt ?? issuedAt,
        qualified: options.qualified ?? true,
        effective_ms: options.qualified === false ? 1000 : 5000,
        retention_tier: options.tier,
      },
    });
  const visit = (id: string, at = contactAt) =>
    db.distribution_profile_entry.create({
      data: { id: randomUUID(), exposure_id: id, occurred_at: at },
    });
  const action = (id: string, name: string, at = contactAt) =>
    db.distribution_video_action.create({
      data: { exposure_id: id, action: name, source_key: randomUUID(), occurred_at: at },
    });
  const contact = async (
    row: { id: string; professional_id: string; visitor_key: string },
    options: { at?: Date; confirmed?: boolean; channel?: string; process?: boolean } = {},
  ) => {
    const result = await db.contact_request.create({
      data: {
        psychologist_id: row.professional_id,
        visitor_key: row.visitor_key.slice(2),
        distribution_confirmed: options.confirmed ?? true,
        distribution_exposure_id: row.id,
        createdAt: options.at ?? contactAt,
        channel: options.channel ?? "whatsapp",
      },
    });
    if (options.process !== false) await ledger.record(result.id);
    return result;
  };
  try {
    assert.equal(await evidence.read(input("missing")), null);
    for (const id of [professionalId, otherProfessional, actor])
      await db.user.create({
        data: { id, name: "Performance QA", email: `${id}@example.invalid` },
      });
    for (const id of [activationId, otherActivation])
      await db.distribution_activation.create({ data: { id, activated_at: from } });

    await t.test("all actions and repeated profile entries share one opportunity", async () => {
      const ctx = randomUUID();
      const row = await exposure(ctx, "a", { tier: 100 });
      for (const name of ["useful", "save", "share", "favoriteProfessional"])
        await action(row.id, name);
      await visit(row.id);
      await visit(row.id);
      await contact(row);
      await contact(row, { at: new Date(contactAt.getTime() + 1) });
      await assert.rejects(action(row.id, "useful"));
      const result = (await evidence.read(input(ctx)))!.videos.get("a")!;
      assert.deepEqual(result, {
        qualifiedOpportunities: 1,
        measuredRetentionOpportunities: 1,
        unknownRetentionOpportunities: 0,
        conversion: { contextKey: ctx, opportunities: 1, conversions: 1 },
        interest: {
          contextKey: ctx,
          opportunities: 1,
          actions: { useful: 1, save: 1, share: 1, profileVisit: 1, favoriteProfessional: 1 },
          retention: { 25: 0, 50: 0, 75: 0, 100: 1 },
        },
      });
      assert.ok(Math.abs(auxiliaryInterestRate(result.interest)! - 1.8) < 1e-12);
    });

    await t.test(
      "early actions count once, not as qualified playback or invented conversion",
      async () => {
        const ctx = randomUUID();
        const early = await exposure(ctx, "a", { qualified: false });
        await action(early.id, "save");
        await action(early.id, "share");
        await visit(early.id);
        await exposure(ctx, "a", { qualified: false });
        await exposure(ctx, "a", { tier: 0 });
        await exposure(ctx, "a");
        const row = (await evidence.read(input(ctx)))!.videos.get("a")!;
        assert.equal(row.interest.opportunities, 3);
        assert.equal(row.conversion.opportunities, 3);
        assert.equal(row.conversion.conversions, 0);
        assert.equal(row.qualifiedOpportunities, 2);
        assert.equal(row.measuredRetentionOpportunities, 1);
        assert.equal(row.unknownRetentionOpportunities, 1);
        assert.deepEqual(row.interest.retention, { 25: 0, 50: 0, 75: 0, 100: 0 });
      },
    );

    await t.test("retention tiers are exclusive, not cumulative", async () => {
      const ctx = randomUUID();
      for (const tier of [0, 25, 50, 75, 100]) await exposure(ctx, "a", { tier });
      const row = (await evidence.read(input(ctx)))!.videos.get("a")!;
      assert.equal(row.measuredRetentionOpportunities, 5);
      assert.deepEqual(row.interest.retention, { 25: 1, 50: 1, 75: 1, 100: 1 });
      assert.ok(Math.abs(auxiliaryInterestRate(row.interest)! - 0.2) < 1e-12);
    });

    await t.test(
      "context, author, activation and half-open time bounds isolate evidence",
      async () => {
        const ctx = randomUUID();
        await action((await exposure(ctx, "a", { issuedAt: from })).id, "save");
        await exposure(ctx, "a", { issuedAt: until });
        await exposure(ctx, "a", { issuedAt: new Date(from.getTime() - 1) });
        await exposure(ctx, "a", { professionalId: otherProfessional });
        await exposure(ctx, "b", { activationId: otherActivation });
        await exposure(randomUUID(), "a");
        for (const at of [until, new Date(issuedAt.getTime() - 1)]) {
          const row = await exposure(ctx, "a", { qualified: false });
          await action(row.id, "favoriteProfessional", at);
          await visit(row.id, at);
          await contact(row, { at });
        }
        await exposure(ctx, "reference-own");
        await action(
          (await exposure(ctx, "reference-other", { professionalId: otherProfessional })).id,
          "useful",
        );
        const result = (await evidence.read({
          ...input(ctx),
          from: new Date(from.getTime() - 5000),
        }))!;
        assert.equal(result.videos.get("a")!.interest.opportunities, 1);
        assert.equal(result.videos.get("a")!.interest.actions.favoriteProfessional, 0);
        assert.equal(result.videos.get("b")!.interest.opportunities, 0);
        assert.equal(result.reference.interest.opportunities, 2);
        assert.equal(result.reference.interest.actions.useful, 1);
      },
    );

    await t.test(
      "soft-deleted actors and removed attribution do not leak into cohorts",
      async () => {
        const ctx = randomUUID();
        const row = await exposure(ctx, "a", { actorId: actor });
        await action(row.id, "share");
        await visit(row.id);
        assert.equal((await evidence.read(input(ctx)))!.videos.get("a")!.interest.opportunities, 1);
        await db.user.update({ where: { id: actor }, data: { deleted: true } });
        assert.equal((await evidence.read(input(ctx)))!.videos.get("a")!.interest.opportunities, 0);
        const guest = await exposure(ctx, "a", { qualified: false });
        await action(guest.id, "save");
        assert.equal((await evidence.read(input(ctx)))!.videos.get("a")!.interest.actions.save, 1);
        await db.distribution_video_action.deleteMany({ where: { exposure_id: guest.id } });
        assert.equal((await evidence.read(input(ctx)))!.videos.get("a")!.interest.opportunities, 0);
      },
    );
    await t.test(
      "canonical contact moves credit on reconciliation; invalid clicks never score",
      async () => {
        const ctx = randomUUID();
        const visitorKey = `v:${randomUUID()}`;
        const a = await exposure(ctx, "a", { qualified: false, visitorKey });
        const b = await exposure(ctx, "b", { qualified: false, visitorKey });
        await contact(b, { at: new Date(contactAt.getTime() + 1) });
        await visit(a.id);
        await contact(a);
        for (const options of [{ confirmed: false }, { channel: "email" }, { process: false }])
          await contact(await exposure(ctx, "b", { qualified: false }), options);
        const result = (await evidence.read(input(ctx)))!;
        assert.equal(result.videos.get("a")!.conversion.conversions, 1);
        assert.equal(result.videos.get("a")!.interest.opportunities, 1);
        assert.equal(result.videos.get("b")!.conversion.conversions, 0);
        assert.equal(result.videos.get("b")!.interest.opportunities, 0);
      },
    );

    await t.test(
      "real weighted auxiliary evidence breaks ties but never outranks conversion",
      async () => {
        const ctx = randomUUID();
        const a = await exposure(ctx, "a", { tier: 100 });
        const b = await exposure(ctx, "b", { tier: 0 });
        await action(b.id, "favoriteProfessional");
        await exposure(ctx, "baseline");
        const rank = async () => {
          const result = (await evidence.read(input(ctx)))!;
          return rankVideosByPerformance(
            ["a", "b"].map((videoId) => ({ videoId, ...result.videos.get(videoId)! })),
            result.reference,
          );
        };
        assert.deepEqual(await rank(), ["b", "a"]);
        await contact(a);
        assert.deepEqual(await rank(), ["a", "b"]);
        assert.equal(
          await db.contact_request.count({
            where: { distribution_exposure_id: b.id },
          }),
          0,
        );
      },
    );

    await t.test(
      "large portfolios, replaced media, unknown baseline and input validation",
      async () => {
        const ctx = randomUUID();
        await exposure(ctx, "a");
        const keys = ["a", "b", ...Array.from({ length: 101 }, (_, i) => `new-${i}`)];
        const result = (await evidence.read(input(ctx, keys)))!;
        assert.equal(result.videos.size, 103);
        assert.equal(result.reference.interest.opportunities, 0);
        assert.deepEqual(
          rankVideosByPerformance(
            ["b", "a"].map((videoId) => ({ videoId, ...result.videos.get(videoId)! })),
            result.reference,
          ),
          ["b", "a"],
        );
        assert.equal((await evidence.read(input(ctx, ["a", "a"])))!.videos.size, 1);
        assert.equal(
          (await evidence.read(input(ctx, ["a-replaced"])))!.videos.get("a-replaced")!.interest
            .opportunities,
          0,
        );
        for (const invalid of [
          { from: until },
          { until: new Date(NaN) },
          { professionalId: "" },
          { contextKey: "" },
          { contextKey: "a".repeat(129) },
          { videoKeys: [] },
          { videoKeys: [" "] },
          { videoKeys: ["a".repeat(1025)] },
          { videoKeys: Array(MAX_PERFORMANCE_CANDIDATES + 1).fill("a") },
        ])
          await assert.rejects(evidence.read({ ...input(ctx), ...invalid }));
        const serialized = JSON.stringify({ ...result, videos: [...result.videos] });
        for (const id of [professionalId, actor, activationId])
          assert.equal(serialized.includes(id), false);
      },
    );
  } finally {
    await db.contact_request.deleteMany({
      where: { psychologist_id: { in: [professionalId, otherProfessional] } },
    });
    await db.distribution_contact_result.deleteMany({
      where: { activation_id: { in: [activationId, otherActivation] } },
    });
    await db.distribution_video_exposure.deleteMany({
      where: { activation_id: { in: [activationId, otherActivation] } },
    });
    await db.distribution_activation.deleteMany({
      where: { id: { in: [activationId, otherActivation] } },
    });
    await db.user.deleteMany({ where: { id: { in: [professionalId, otherProfessional, actor] } } });
    await db.$disconnect();
  }
});
