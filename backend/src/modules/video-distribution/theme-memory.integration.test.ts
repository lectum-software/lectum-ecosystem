import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionContactResults } from "./contact-results-repository";
import { exposureContextKey } from "./exposure-context";
import { DistributionExposureRepository } from "./exposure-repository";
import { DistributionLearningReset } from "./learning-reset-repository";
import { DistributionThemeMemory } from "./theme-memory-repository";

test("learned themes persist minimal positive evidence with ownership and reset protection", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const [actor, other, professional, activation, community, guest, session] = Array.from(
    { length: 7 },
    () => randomUUID(),
  );
  const slug = `theme-${community}`;
  const viewer = { userId: actor, visitorKey: null, measurementAllowed: true };
  const anonymous = { userId: null, visitorKey: guest, measurementAllowed: true };
  const repo = new DistributionExposureRepository(db, activation, async () => true);
  const memory = new DistributionThemeMemory(db, activation, async () => true);
  const reset = new DistributionLearningReset(db);
  const results = new DistributionContactResults(db, activation, async () => true);
  const issue = (surface = "community", durationMs = 30000) => ({
    id: randomUUID(),
    professionalId: professional,
    videoKey: randomUUID(),
    contextKey: exposureContextKey(surface, slug),
    issuedAt: new Date(Date.now() - 90000),
    durationMs,
  });
  const interval = (ms: number, visibleFraction = 0.8) => ({
    startMs: 0,
    endMs: ms,
    mediaStartMs: 0,
    mediaEndMs: ms,
    playbackRate: 1,
    visibleFraction,
    playing: true,
    buffering: false,
    documentVisible: true,
  });
  try {
    for (const id of [actor, other, professional])
      await db.user.create({
        data: {
          id,
          name: "QA theme memory",
          email: `${id}@example.invalid`,
          role: id === professional ? "psicologo" : "paciente",
        },
      });
    await db.community.create({ data: { id: community, name: "QA theme", slug } });
    await db.distribution_activation.create({
      data: { id: activation, activated_at: new Date(Date.now() - 180000) },
    });
    await db.visitor_session.create({ data: { visitor_id: guest, session_id: session } });
    await t.test(
      "a qualified opportunity is not enough to infer interest; 80% visibility is required",
      async () => {
        await repo.record(viewer, issue(), [interval(5000)]);
        await repo.record(viewer, issue(), [interval(14999)]);
        await repo.record(viewer, issue(), [interval(15000, 0.79)]);
        assert.deepEqual(await memory.read(viewer), []);
      },
    );
    const item = issue();
    await t.test(
      "approved retention is consolidated idempotently without raw-event dependence",
      async () => {
        await repo.record(viewer, item, [interval(15000)]);
        await repo.record(viewer, item, [interval(15000)]);
        assert.deepEqual(await memory.read(viewer), [slug]);
        assert.equal(
          await db.distribution_theme_memory.count({ where: { activation_id: activation } }),
          1,
        );
        await db.distribution_video_exposure.delete({ where: { id: item.id } });
        assert.deepEqual(await memory.read(viewer), [slug]);
      },
    );
    await t.test(
      "consent, foreign actors, inactive communities and activation boundaries are enforced",
      async () => {
        assert.deepEqual(await memory.read({ ...viewer, measurementAllowed: false }), []);
        assert.deepEqual(await memory.read({ ...viewer, userId: other }), []);
        assert.deepEqual(
          await new DistributionThemeMemory(db, activation, async () => false).read(viewer),
          [],
        );
        assert.deepEqual(
          await new DistributionThemeMemory(db, randomUUID(), async () => true).read(viewer),
          [],
        );
        assert.equal(
          await repo.record({ ...viewer, userId: other, measurementAllowed: false }, issue(), [
            interval(15000),
          ]),
          "not-permitted",
        );
        await db.community.update({ where: { id: community }, data: { active: false } });
        assert.deepEqual(await memory.read(viewer), []);
        await db.community.update({ where: { id: community }, data: { active: true } });
      },
    );
    await t.test(
      "only proven aliases can be read, and guest reset clears the learned theme",
      async () => {
        await repo.record(anonymous, issue("reels-community", 300000), [interval(60000)]);
        assert.deepEqual(await memory.read(anonymous), [slug]);
        assert.equal(await reset.reset({ visitorId: guest, sessionId: session }), true);
        assert.deepEqual(await memory.read(anonymous), []);
        // A heartbeat issued before reset cannot restore the aggregate.
        await repo.record(anonymous, issue("reels-community", 300000), [interval(60000)]);
        assert.deepEqual(await memory.read(anonymous), []);
        const current = { ...issue(), issuedAt: new Date(Date.now() + 10) };
        const futureRepo = new DistributionExposureRepository(
          db,
          activation,
          async () => true,
          () => new Date(current.issuedAt.getTime() + 30000),
        );
        await futureRepo.record(anonymous, current, [interval(15000)]);
        const contact = await db.contact_request.create({
          data: {
            user_id: other,
            visitor_key: guest,
            psychologist_id: professional,
            channel: "whatsapp",
            distribution_confirmed: true,
          },
        });
        await results.record(contact.id);
        assert.equal(
          (
            await db.distribution_theme_memory.findFirstOrThrow({
              where: { activation_id: activation, visitor_key: `v:${guest}` },
            })
          ).actor_user_id,
          other,
        );
        assert.deepEqual(await memory.read(anonymous), []);
        assert.deepEqual(await memory.read({ ...viewer, userId: other }), [slug]);
        assert.equal(await reset.reset({ userId: other }), true);
        assert.deepEqual(await memory.read({ ...viewer, userId: other }), []);
        assert.deepEqual(
          await memory.read(viewer),
          [slug],
          "another account's evidence is untouched",
        );
      },
    );
    await t.test("older backend reset invalidates an undeleted summary", async () => {
      await db.distribution_learning_boundary.upsert({
        where: { visitor_key: `u:${actor}` },
        create: { visitor_key: `u:${actor}`, actor_user_id: actor, reset_at: new Date() },
        update: { reset_at: new Date() },
      });
      assert.equal(
        await db.distribution_theme_memory.count({
          where: { activation_id: activation, actor_user_id: actor },
        }),
        1,
      );
      assert.deepEqual(await memory.read(viewer), []);
    });
    await t.test(
      "account reset deletes learned themes without deleting raw performance",
      async () => {
        const before = await db.distribution_video_exposure.count({
          where: { activation_id: activation },
        });
        assert.equal(await reset.reset({ userId: actor }), true);
        assert.deepEqual(await memory.read(viewer), []);
        assert.equal(
          await db.distribution_video_exposure.count({ where: { activation_id: activation } }),
          before,
        );
        await repo.record(viewer, item, [interval(15000)]);
        assert.deepEqual(await memory.read(viewer), []);
      },
    );
    await t.test(
      "claim and account reset cannot resurrect old anonymous theme evidence",
      async () => {
        const browser = randomUUID();
        const guestViewer = { ...anonymous, visitorKey: browser };
        await repo.record(guestViewer, issue(), [interval(15000)]);
        assert.deepEqual(await memory.read(guestViewer), [slug]);
        const contact = await db.contact_request.create({
          data: {
            user_id: actor,
            visitor_key: browser,
            psychologist_id: professional,
            channel: "whatsapp",
            distribution_confirmed: true,
          },
        });
        await Promise.all([reset.reset({ userId: actor }), results.record(contact.id)]);
        assert.deepEqual(await memory.read(viewer), []);
        assert.deepEqual(await memory.read(guestViewer), []);
        assert.equal(
          await db.distribution_theme_memory.count({
            where: { activation_id: activation, visitor_key: `v:${browser}` },
          }),
          0,
        );
      },
    );
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activation } });
    await db.contact_request.deleteMany({ where: { user_id: { in: [actor, other] } } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activation } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.distribution_learning_boundary.deleteMany({ where: { visitor_key: `v:${guest}` } });
    await db.visitor_session.deleteMany({ where: { visitor_id: guest } });
    await db.community.deleteMany({ where: { id: community } });
    await db.user.deleteMany({ where: { id: { in: [actor, other, professional] } } });
    await db.$disconnect();
  }
});
