import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  DistributionProfileVisitEvidence,
  MAX_PROFILE_VISIT_CANDIDATES,
} from "./profile-visit-evidence-repository";

test("profile visit evidence uses deduplicated contextual delivery cohorts", {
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
  const from = new Date("2026-12-20T10:00:00Z");
  const until = new Date("2026-12-20T11:00:00Z");
  const issuedAt = new Date("2026-12-20T10:30:00Z");
  const contextKey = "home:profile-evidence";
  const input = { professionalId, contextKey, videoKeys: ["a", "b", "new"], from, until };
  const evidence = new DistributionProfileVisitEvidence(db, activationId);
  const exposure = async (
    videoKey: string,
    options: {
      qualified?: boolean;
      professionalId?: string;
      contextKey?: string;
      activationId?: string;
      issuedAt?: Date;
      actorId?: string;
    } = {},
  ) => {
    const row = await db.distribution_video_exposure.create({
      data: {
        id: randomUUID(),
        activation_id: options.activationId ?? activationId,
        professional_id: options.professionalId ?? professionalId,
        context_key: options.contextKey ?? contextKey,
        video_key: videoKey,
        visitor_key: options.actorId ? `u:${options.actorId}` : `v:${randomUUID()}`,
        actor_user_id: options.actorId,
        issued_at: options.issuedAt ?? issuedAt,
        qualified: options.qualified ?? false,
        effective_ms: options.qualified ? 5000 : 0,
      },
    });
    return row.id;
  };
  const visit = (exposureId: string, time = issuedAt) =>
    db.distribution_profile_entry.create({
      data: { id: randomUUID(), exposure_id: exposureId, occurred_at: time },
    });
  try {
    assert.equal(await evidence.read(input), null);
    for (const id of [professionalId, otherProfessional, actor])
      await db.user.create({
        data: { id, name: "Profile evidence QA", email: `${id}@example.invalid` },
      });
    for (const id of [activationId, otherActivation])
      await db.distribution_activation.create({ data: { id, activated_at: from } });

    const a = await exposure("a");
    await visit(a);
    await visit(a);
    await visit(a);
    await exposure("a", { qualified: true });
    await exposure("a");
    await visit(await exposure("b", { qualified: true }));
    await visit(await exposure("reference", { professionalId: otherProfessional }));
    await exposure("reference-own", { qualified: true });

    await t.test(
      "early visits count once without inventing qualified exposure or contact",
      async () => {
        const result = (await evidence.read(input))!;
        assert.deepEqual(result.videos.get("a"), {
          contextKey,
          qualifiedOpportunities: 1,
          opportunities: 2,
          profileVisits: 1,
        });
        assert.deepEqual(result.videos.get("b"), {
          contextKey,
          qualifiedOpportunities: 1,
          opportunities: 1,
          profileVisits: 1,
        });
        assert.deepEqual(result.videos.get("new"), {
          contextKey,
          qualifiedOpportunities: 0,
          opportunities: 0,
          profileVisits: 0,
        });
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          0,
        );
        assert.equal(
          (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: a } })).qualified,
          false,
        );
      },
    );

    await t.test(
      "context, author, activation and timestamps cannot leak into candidates",
      async () => {
        await visit(await exposure("a", { professionalId: otherProfessional }));
        await visit(await exposure("a", { contextKey: "community:profile-evidence" }));
        await visit(await exposure("a", { activationId: otherActivation }));
        await visit(await exposure("a", { issuedAt: new Date(from.getTime() - 1) }));
        await visit(await exposure("a", { issuedAt: until }), until);
        await visit(await exposure("a"), new Date(issuedAt.getTime() - 1));
        await visit(await exposure("a"), until);
        const result = (await evidence.read(input))!;
        assert.equal(result.videos.get("a")!.profileVisits, 1);
        assert.equal(result.videos.get("a")!.opportunities, 2);
        assert.deepEqual(result.reference, {
          contextKey,
          qualifiedOpportunities: 1,
          opportunities: 2,
          profileVisits: 1,
        });
        assert.equal(
          (await evidence.read({ ...input, from: new Date(from.getTime() - 5000) }))!.videos.get(
            "a",
          )!.profileVisits,
          1,
        );
      },
    );

    await t.test(
      "soft-deleted actors are excluded and guest entries remain independent",
      async () => {
        await visit(await exposure("a", { actorId: actor, qualified: true }));
        assert.equal((await evidence.read(input))!.videos.get("a")!.profileVisits, 2);
        await db.user.update({ where: { id: actor }, data: { deleted: true } });
        assert.equal((await evidence.read(input))!.videos.get("a")!.profileVisits, 1);
        assert.equal((await evidence.read(input))!.videos.get("a")!.qualifiedOpportunities, 1);
      },
    );

    await t.test(
      "reference excludes all candidate identities and portfolios above 100 remain whole",
      async () => {
        const keys = [...input.videoKeys, ...Array.from({ length: 101 }, (_, i) => `new-${i}`)];
        const result = (await evidence.read({ ...input, videoKeys: keys }))!;
        assert.equal(result.videos.size, 104);
        assert.equal(result.reference.opportunities, 2);
        assert.equal(result.reference.profileVisits, 1);
        assert.equal(
          (await evidence.read({ ...input, videoKeys: ["a", "a", "b"] }))!.videos.size,
          2,
        );
      },
    );

    await t.test("replaced media identity starts without inherited visits", async () => {
      const result = (await evidence.read({ ...input, videoKeys: ["a-replaced", "b"] }))!;
      assert.equal(result.videos.get("a-replaced")!.profileVisits, 0);
      assert.equal(result.videos.get("a-replaced")!.opportunities, 0);
    });

    await t.test("query rejects invalid bounds and returns no personal identifiers", async () => {
      for (const invalid of [
        { from: until },
        { until: new Date("invalid") },
        { videoKeys: [] },
        { videoKeys: [" "] },
        { contextKey: " " },
        { professionalId: "" },
        { videoKeys: Array.from({ length: MAX_PROFILE_VISIT_CANDIDATES + 1 }, (_, i) => `${i}`) },
      ])
        await assert.rejects(
          evidence.read({ ...input, ...invalid }),
          /Invalid profile visit evidence query/,
        );
      const result = (await evidence.read(input))!;
      const serialized = JSON.stringify({ ...result, videos: [...result.videos] });
      for (const id of [professionalId, actor, a]) assert.equal(serialized.includes(id), false);
    });

    await t.test("deleting an entry removes its signal without deleting the delivery", async () => {
      await db.distribution_profile_entry.deleteMany({ where: { exposure_id: a } });
      const result = (await evidence.read(input))!;
      assert.equal(result.videos.get("a")!.profileVisits, 0);
      assert.equal(result.videos.get("a")!.opportunities, 1);
      assert.ok(await db.distribution_video_exposure.findUnique({ where: { id: a } }));
    });
  } finally {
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
