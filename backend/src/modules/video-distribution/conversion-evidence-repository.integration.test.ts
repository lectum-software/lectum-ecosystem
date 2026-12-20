import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionContactResults } from "./contact-results-repository";
import {
  DistributionConversionEvidence,
  MAX_CONVERSION_CANDIDATES,
} from "./conversion-evidence-repository";
import { smoothContextualConversion } from "./video-evidence-policy";

test("conversion cohorts credit canonical results using real PostgreSQL", {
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
  const from = new Date(Date.now() - 120_000);
  const issuedAt = new Date(from.getTime() + 10_000);
  const contactAt = new Date(from.getTime() + 20_000);
  const until = new Date(from.getTime() + 60_000);
  const evidence = new DistributionConversionEvidence(db, activationId);
  const ledger = new DistributionContactResults(db, activationId, async () => true);
  const input = (contextKey: string, videoKeys = ["a", "b", "new"]) => ({
    professionalId: professional,
    contextKey,
    videoKeys,
    from,
    until,
  });
  const exposure = (
    context: string,
    video: string,
    options: {
      qualified?: boolean;
      professionalId?: string;
      activationId?: string;
      issuedAt?: Date;
      visitor?: string;
    } = {},
  ) =>
    db.distribution_video_exposure.create({
      data: {
        id: randomUUID(),
        activation_id: options.activationId ?? activationId,
        professional_id: options.professionalId ?? professional,
        visitor_key: `v:${options.visitor ?? randomUUID()}`,
        video_key: video,
        context_key: context,
        issued_at: options.issuedAt ?? issuedAt,
        qualified: options.qualified ?? true,
        effective_ms: options.qualified === false ? 1000 : 5000,
      },
    });
  const contact = async (
    row: { id: string; professional_id: string; visitor_key: string },
    options: {
      at?: Date;
      profile?: boolean;
      confirmed?: boolean;
      deleted?: boolean;
      channel?: string;
      origin?: boolean;
      actorId?: string;
      process?: boolean;
    } = {},
  ) => {
    const entry = options.profile
      ? await db.distribution_profile_entry.create({
          data: {
            id: randomUUID(),
            exposure_id: row.id,
            occurred_at: issuedAt,
          },
        })
      : null;
    const result = await db.contact_request.create({
      data: {
        psychologist_id: row.professional_id,
        visitor_key: row.visitor_key.slice(2),
        user_id: options.actorId,
        createdAt: options.at ?? contactAt,
        distribution_confirmed: options.confirmed ?? true,
        distribution_exposure_id: options.origin === false ? null : row.id,
        distribution_profile_entry_id: entry?.id,
        deleted: options.deleted ?? false,
        channel: options.channel ?? "whatsapp",
      },
    });
    if (options.process !== false) await ledger.record(result.id);
    return result;
  };
  try {
    assert.equal(await evidence.read(input("missing")), null);
    for (const id of [professional, otherProfessional, actor])
      await db.user.create({
        data: {
          id,
          name: "Conversion cohort QA",
          email: `${id}@example.invalid`,
          role: id === actor ? "paciente" : "psicologo",
        },
      });
    for (const id of [activationId, otherActivation])
      await db.distribution_activation.create({ data: { id, activated_at: from } });

    await t.test(
      "direct and profile clicks count once, including before five seconds",
      async () => {
        const ctx = randomUUID();
        const a = await exposure(ctx, "a");
        const b = await exposure(ctx, "b", { qualified: false });
        await contact(a);
        await contact(a, { at: new Date(contactAt.getTime() + 1000) });
        await contact(b, { profile: true });
        await exposure(ctx, "a");
        await exposure(ctx, "reference", { professionalId: otherProfessional });
        const result = (await evidence.read(input(ctx)))!;
        assert.deepEqual(result.videos.get("a"), {
          contextKey: ctx,
          qualifiedOpportunities: 2,
          opportunities: 2,
          conversions: 1,
        });
        assert.deepEqual(result.videos.get("b"), {
          contextKey: ctx,
          qualifiedOpportunities: 0,
          opportunities: 1,
          conversions: 1,
        });
        assert.equal(result.videos.get("new")!.opportunities, 0);
        assert.equal(smoothContextualConversion(result.videos.get("a")!, result.reference), 1 / 32);
      },
    );

    await t.test(
      "out-of-order reconciliation transfers credit, never creates another conversion",
      async () => {
        const ctx = randomUUID();
        const visitor = randomUUID();
        const a = await exposure(ctx, "a", { visitor });
        const b = await exposure(ctx, "b", { visitor });
        await contact(b, { at: new Date(contactAt.getTime() + 1000) });
        const earlier = await contact(a);
        await ledger.record(earlier.id);
        const result = (await evidence.read(input(ctx)))!;
        assert.equal(result.videos.get("a")!.conversions, 1);
        assert.equal(result.videos.get("b")!.conversions, 0);
      },
    );

    await t.test(
      "first contact without video is not reassigned to a later video click",
      async () => {
        const ctx = randomUUID();
        const row = await exposure(ctx, "a", { qualified: false });
        await contact(row, { origin: false });
        await contact(row, { at: new Date(contactAt.getTime() + 1000) });
        assert.equal((await evidence.read(input(ctx)))!.videos.get("a")!.opportunities, 0);
      },
    );
    await t.test(
      "baseline excludes all candidates and isolates author, context, activation and period",
      async () => {
        const ctx = randomUUID();
        await exposure(ctx, "a", { issuedAt: from });
        await exposure(ctx, "a", { issuedAt: until });
        await exposure(ctx, "a", { issuedAt: new Date(from.getTime() - 1) });
        await exposure(ctx, "a", { professionalId: otherProfessional });
        await exposure(ctx, "b", { professionalId: otherProfessional });
        await exposure(ctx, "a", { activationId: otherActivation });
        await exposure(randomUUID(), "a");
        await exposure(ctx, "reference-own");
        const baseline = await exposure(ctx, "reference-other", {
          professionalId: otherProfessional,
        });
        await contact(baseline);
        const result = (await evidence.read(input(ctx)))!;
        assert.equal(result.videos.get("a")!.opportunities, 1);
        assert.equal(result.videos.get("b")!.opportunities, 0);
        assert.deepEqual(result.reference, {
          contextKey: ctx,
          opportunities: 2,
          conversions: 1,
          qualifiedOpportunities: 2,
        });
        const beforeActivation = await evidence.read({
          ...input(ctx),
          from: new Date(from.getTime() - 60_000),
        });
        assert.equal(beforeActivation!.videos.get("a")!.opportunities, 1);
      },
    );

    await t.test(
      "unconfirmed, deleted, wrong channel, pending and future contacts give no credit",
      async () => {
        const ctx = randomUUID();
        for (const options of [
          { confirmed: false },
          { deleted: true },
          { channel: "email" },
          { process: false },
          { at: until },
          { at: new Date(issuedAt.getTime() - 1) },
        ])
          await contact(await exposure(ctx, "a", { qualified: false }), options);
        const deletedLater = await contact(await exposure(ctx, "a", { qualified: false }));
        await db.contact_request.update({
          where: { id: deletedLater.id },
          data: { deleted: true },
        });
        const result = (await evidence.read(input(ctx)))!;
        assert.equal(result.videos.get("a")!.conversions, 0);
        assert.equal(result.videos.get("a")!.opportunities, 0);
      },
    );

    await t.test(
      "guest/account merge preserves the original source and one conversion",
      async () => {
        const ctx = randomUUID();
        const visitor = randomUUID();
        const a = await exposure(ctx, "a", { visitor });
        const b = await exposure(ctx, "b");
        await contact(b, { actorId: actor, at: new Date(contactAt.getTime() + 1000) });
        await contact(a);
        await contact(a, { actorId: actor, at: new Date(contactAt.getTime() + 2000) });
        const result = (await evidence.read(input(ctx)))!;
        assert.equal(result.videos.get("a")!.conversions, 1);
        assert.equal(result.videos.get("b")!.conversions, 0);
        await db.user.update({ where: { id: actor }, data: { deleted: true } });
        assert.equal((await evidence.read(input(ctx)))!.videos.get("a")!.conversions, 0);
      },
    );

    await t.test(
      "empty reference stays unknown; invalid inputs fail and candidates deduplicate",
      async () => {
        const ctx = randomUUID();
        const result = (await evidence.read(input(ctx, ["a", "a"])))!;
        assert.equal(result.videos.size, 1);
        assert.equal(smoothContextualConversion(result.videos.get("a")!, result.reference), null);
        for (const change of [
          { videoKeys: [] },
          { videoKeys: Array(MAX_CONVERSION_CANDIDATES + 1).fill("a") },
          { videoKeys: [""] },
          { videoKeys: ["a".repeat(1025)] },
          { contextKey: "" },
          { contextKey: "a".repeat(129) },
          { professionalId: "" },
          { from: until },
          { until: new Date(NaN) },
        ])
          await assert.rejects(evidence.read({ ...input(ctx), ...change }));
      },
    );
  } finally {
    await db.contact_request.deleteMany({
      where: { psychologist_id: { in: [professional, otherProfessional] } },
    });
    await db.distribution_contact_result.deleteMany({
      where: { activation_id: { in: [activationId, otherActivation] } },
    });
    await db.distribution_video_exposure.deleteMany({
      where: { activation_id: { in: [activationId, otherActivation] } },
    });
    await db.distribution_visitor_claim.deleteMany({ where: { user_id: actor } });
    await db.distribution_activation.deleteMany({
      where: { id: { in: [activationId, otherActivation] } },
    });
    await db.user.deleteMany({ where: { id: { in: [professional, otherProfessional, actor] } } });
    await db.$disconnect();
  }
});
