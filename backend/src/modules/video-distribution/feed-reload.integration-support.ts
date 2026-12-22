import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { DistributionExposureRepository } from "./exposure-repository";
import { exposureVideoKey } from "./exposure-video-identity";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { DistributionLearningReset } from "./learning-reset-repository";
import { createPersistedFeedFlow } from "./persisted-feed-flow";
import { DistributionProfileEntries } from "./profile-entry-service";

export async function testFeedReload(t: TestContext, db: PrismaClient, activationId: string) {
  const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
  const sessionId = randomUUID();
  const context = { surface: "home" as const, communitySlug: null };
  const input = { hiddenProfessionalIds: new Set<string>() };
  const ranking = { from: new Date(Date.now() - 180000), until: new Date(Date.now() + 120000) };
  const flow = () => createPersistedFeedFlow(db, context, ranking, activationId);
  const profiles = new DistributionProfileEntries(db, activationId);
  const states = new DistributionFeedStateRepository(db, activationId);
  const first = await flow().start(viewer, input, randomUUID());
  if (first.status !== "ready") throw new Error("Expected reload fixture");
  let state = first.state;
  const professional = state.members[0].professionalId;
  const other = state.members[1].professionalId;
  const session = await db.visitor_session.create({
    data: { visitor_id: viewer.visitorKey, session_id: sessionId },
  });
  try {
    await t.test(
      "reload permits unobserved videos again and retry reuses the new delivery",
      async () => {
        const id = randomUUID();
        const next = await flow().start(viewer, input, id, state.id);
        if (next.status !== "ready") throw new Error("Expected reload delivery");
        assert.deepEqual(
          next.state.members.map((m) => m.videoId),
          state.members.map((m) => m.videoId),
        );
        assert.ok(
          next.state.members.every((m) => m.interestedBatches === 0 && m.weakBatches === 0),
        );
        assert.deepEqual(await flow().start(viewer, input, id, state.id), next);
        assert.equal(next.state.history.deliveredVideoIds.length, next.state.members.length);
        state = next.state;
      },
    );
    await t.test(
      "reload retains profile interest without spending an unobserved second chance",
      async () => {
        const member = state.members.find((m) => m.professionalId === professional)!;
        assert.equal(
          await profiles.record(viewer, { exposureId: member.exposureId, eventId: randomUUID() }),
          true,
        );
        const next = await flow().start(viewer, input, randomUUID(), state.id);
        if (next.status !== "ready") throw new Error("Expected interested reload");
        assert.equal(
          next.state.members.find((m) => m.professionalId === professional)?.interestedBatches,
          1,
        );
        const again = await flow().start(viewer, input, randomUUID(), next.state.id);
        if (again.status !== "ready") throw new Error("Expected neutral reload");
        const retained = again.state.members.find((m) => m.professionalId === professional)!;
        assert.equal(retained.interestedBatches, 1);
        assert.equal(retained.weakBatches, 0);
        state = again.state;
      },
    );
    await t.test("new visit recovers interest without a browser predecessor ID", async () => {
      const next = await flow().start(viewer, input, randomUUID());
      if (next.status !== "ready") throw new Error("Expected recovered visit");
      const member = next.state.members.find((m) => m.professionalId === professional)!;
      assert.equal(member.interestedBatches, 1);
      assert.equal(member.weakBatches, 0);
      assert.notEqual(next.state.id, state.id);
      assert.equal(next.state.history.deliveredVideoIds.length, next.state.members.length);
      assert.deepEqual(await flow().start(viewer, input, next.state.id), next);
      assert.equal((await states.latest(viewer, context))?.id, next.state.id);
      const future = new DistributionFeedStateRepository(
        db,
        activationId,
        async () => true,
        () => new Date(Date.now() + 91 * 86400000),
      );
      assert.equal(await future.latest(viewer, context), null);
      assert.equal(await states.latest({ ...viewer, measurementAllowed: false }, context), null);
      assert.equal(await states.latest({ ...viewer, visitorKey: randomUUID() }, context), null);
      assert.equal(
        await states.latest(viewer, {
          surface: "community",
          communitySlug: member.candidate.communitySlug,
        }),
        null,
      );
      state = next.state;
    });
    await t.test(
      "qualified videos move behind unseen videos but remain available after reload",
      async () => {
        const catalog = new DistributionFeedCandidatesRepository(db);
        const issuedAt = new Date();
        const measurements = new DistributionExposureRepository(
          db,
          activationId,
          async () => true,
          () => new Date(issuedAt.getTime() + 6000),
        );
        const mark = async (candidate: Parameters<typeof exposureVideoKey>[0]) =>
          measurements.record(
            viewer,
            {
              id: randomUUID(),
              professionalId: candidate.professionalId,
              videoKey: exposureVideoKey(candidate),
              contextKey: "community:reels:reload",
              issuedAt,
              durationMs: 30000,
            },
            [
              {
                startMs: 0,
                endMs: 5000,
                mediaStartMs: 0,
                mediaEndMs: 5000,
                playbackRate: 1,
                visibleFraction: 0.8,
                playing: true,
                buffering: false,
                documentVisible: true,
              },
            ],
          );
        const watched = state.members.find((m) => m.professionalId === professional)!;
        await mark(watched.candidate);
        const next = await flow().start(viewer, input, randomUUID(), state.id);
        if (next.status !== "ready") throw new Error("Expected unseen alternatives");
        assert.notEqual(
          next.state.members.find((m) => m.professionalId === professional)?.videoId,
          watched.videoId,
        );
        for (const member of state.members) {
          for (const kind of ["original", "response"] as const) {
            const page = await catalog.page({ professionalId: member.professionalId, kind });
            assert.equal(page.nextAfterId, null);
            for (const candidate of page.candidates) await mark(candidate);
          }
        }
        const seen = await flow().start(viewer, input, randomUUID(), next.state.id);
        assert.equal(seen.status, "ready");
        if (seen.status !== "ready") throw new Error("Seen catalog must remain available");
        assert.equal(seen.state.members.length, 2);
        state = seen.state;
      },
    );
    await t.test("contacted and hidden professionals remain excluded after reload", async () => {
      const contact = await db.contact_request.create({
        data: {
          psychologist_id: other,
          visitor_key: viewer.visitorKey,
          distribution_confirmed: true,
        },
      });
      try {
        const next = await flow().start(viewer, input, randomUUID());
        if (next.status !== "ready") throw new Error("Expected remaining interest");
        assert.deepEqual(
          next.state.members.map((m) => m.professionalId),
          [professional],
        );
        assert.equal(next.state.members[0].interestedBatches, 1);
        const hidden = await flow().start(
          viewer,
          { hiddenProfessionalIds: new Set([professional]) },
          randomUUID(),
          state.id,
        );
        assert.equal(hidden.status, "exhausted");
      } finally {
        await db.contact_request.delete({ where: { id: contact.id } });
      }
    });
    await t.test(
      "predecessor revisions and reset are checked under the ownership lock",
      async () => {
        assert.equal(
          await states.create(viewer, context, state.members, randomUUID(), {
            id: state.id,
            revision: state.revision + 1,
          }),
          null,
        );
        assert.equal(
          await new DistributionLearningReset(db).reset({
            visitorId: viewer.visitorKey,
            sessionId,
          }),
          true,
        );
        assert.equal(
          await states.create(viewer, context, state.members, randomUUID(), {
            id: state.id,
            revision: state.revision,
          }),
          null,
        );
        assert.equal(await states.latest(viewer, context), null);
        const next = await flow().start(viewer, input, randomUUID());
        if (next.status !== "ready") throw new Error("Expected clean flow after reset");
        assert.ok(next.state.members.every((m) => m.interestedBatches === 0));
        assert.equal(
          await states.create(viewer, context, next.state.members, randomUUID(), {
            id: state.id,
            revision: state.revision,
          }),
          null,
          "fresh media must not resurrect an expired predecessor",
        );
      },
    );
    await t.test(
      "foreign predecessor and missing permission cannot import another visitor's interest",
      async () => {
        const own = await flow().start(viewer, input, randomUUID());
        if (own.status !== "ready") throw new Error("Expected private source");
        await profiles.record(viewer, {
          exposureId: own.state.members[0].exposureId,
          eventId: randomUUID(),
        });
        const interested = await flow().start(viewer, input, randomUUID(), own.state.id);
        if (interested.status !== "ready") throw new Error("Expected private interest");
        assert.ok(interested.state.members.some((m) => m.interestedBatches === 1));
        const community = createPersistedFeedFlow(
          db,
          {
            surface: "community",
            communitySlug: own.state.members[0].candidate.communitySlug,
          },
          ranking,
          activationId,
        );
        const direct = await community.start(viewer, input, randomUUID(), interested.state.id);
        if (direct.status !== "ready") throw new Error("Expected independent context");
        assert.ok(direct.state.members.every((m) => m.interestedBatches === 0));
        const stranger = { ...viewer, visitorKey: randomUUID() };
        const next = await flow().start(stranger, input, randomUUID(), interested.state.id);
        if (next.status !== "ready") throw new Error("Expected independent visitor");
        assert.ok(next.state.members.every((m) => m.interestedBatches === 0));
        const explicitUnknown = await flow().start(viewer, input, randomUUID(), randomUUID());
        if (explicitUnknown.status !== "ready") throw new Error("Expected explicit fresh context");
        assert.ok(explicitUnknown.state.members.every((m) => m.interestedBatches === 0));
        assert.deepEqual(
          await flow().start(
            { ...viewer, measurementAllowed: false },
            input,
            randomUUID(),
            state.id,
          ),
          { status: "disabled" },
        );
        await assert.rejects(() => flow().start(viewer, input, state.id, state.id));
      },
    );
  } finally {
    await db.distribution_learning_boundary.deleteMany({
      where: { visitor_key: `v:${viewer.visitorKey}` },
    });
    await db.visitor_session.delete({ where: { id: session.id } });
  }
}
