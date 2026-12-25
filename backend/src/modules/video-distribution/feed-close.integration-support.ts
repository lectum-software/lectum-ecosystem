import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import express from "express";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { distributionExposureRoutes } from "@/modules/api/public/analytics/distribution-exposure";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { DistributionLearningReset } from "./learning-reset-repository";
import type { ObservedFeedMember } from "./observed-feed-batch-service";
import { createPersistedFeedFlow } from "./persisted-feed-flow";
import { DistributionProfileEntries } from "./profile-entry-service";
import { DistributionVideoMemory } from "./video-memory-repository";

export async function testFeedClosure(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  templates: ObservedFeedMember[],
) {
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const otherVisitor = randomUUID();
  const viewer = { userId: null, visitorKey: visitorId, measurementAllowed: true };
  const context = { surface: "home" as const, communitySlug: null };
  const states = new DistributionFeedStateRepository(db, activationId);
  const tracking = new DistributionExposureTracking(db, activationId);
  const profiles = new DistributionProfileEntries(db, activationId);
  const flow = createPersistedFeedFlow(
    db,
    context,
    {
      from: new Date(Date.now() - 180_000),
      until: new Date(Date.now() + 120_000),
    },
    activationId,
  );
  const input = {
    professionalIds: templates.map((m) => m.professionalId),
    hiddenProfessionalIds: new Set<string>(),
  };
  const seed = async () => {
    const members: ObservedFeedMember[] = [];
    for (const template of templates) {
      const id = randomUUID();
      assert.deepEqual(
        await tracking.issue(viewer, {
          ...template.candidate,
          id,
          issuedAt: new Date(Date.now() - 120_000),
          surface: "home",
        }),
        { exposureId: id },
      );
      members.push({ ...template, exposureId: id, closed: false });
    }
    const state = await states.create(viewer, context, members);
    assert.ok(state);
    return state;
  };
  const play = async (id: string, ms: number) => {
    assert.equal(
      await tracking.heartbeat(viewer, {
        exposureId: id,
        intervals: [
          {
            startMs: 0,
            endMs: ms,
            mediaStartMs: 0,
            mediaEndMs: ms,
            playbackRate: 1,
            visibleFraction: 0.8,
            playing: true,
            buffering: false,
            documentVisible: true,
          },
        ],
      }),
      "updated",
    );
  };
  const flags = ["VIDEO_DISTRIBUTION_EXPOSURES_ENABLED", "VIDEO_DISTRIBUTION_RESULTS_ENABLED"];
  const previousFlags = flags.map((key) => process.env[key]);
  const app = express();
  app.use(express.json());
  app.use("/exposure", distributionExposureRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = async (body: unknown, headers = {}, path = "close") => {
    const response = await fetch(`${host}/exposure/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    assert.equal(response.headers.get("cache-control"), "no-store");
    return {
      status: response.status,
      body: response.status === 204 ? null : await response.json(),
    };
  };
  const body = (state: Awaited<ReturnType<typeof seed>>, index = 0, revision = 0) => ({
    visitor_id: visitorId,
    session_id: sessionId,
    measurement_allowed: true,
    stateId: state.id,
    exposureId: state.members[index].exposureId,
    revision,
  });
  try {
    for (const key of flags) process.env[key] = "true";
    await db.visitor_session.createMany({
      data: [
        { visitor_id: visitorId, session_id: sessionId },
        { visitor_id: otherVisitor, session_id: sessionId },
      ],
    });
    await t.test(
      "standalone closure records only measured skips, without a feed revision",
      async () => {
        const other = { ...viewer, visitorKey: otherVisitor };
        const id = randomUUID();
        assert.ok(
          await tracking.issue(other, {
            ...templates[0].candidate,
            id,
            issuedAt: new Date(Date.now() - 120000),
            surface: "post",
          }),
        );
        const payload = {
          exposureId: id,
          visitor_id: otherVisitor,
          session_id: sessionId,
          measurement_allowed: true,
        };
        const memory = new DistributionVideoMemory(db, activationId);
        const row = await db.distribution_video_exposure.findUniqueOrThrow({ where: { id } });
        const read = () => memory.read(other, [row.video_key]);
        assert.deepEqual(await request(payload, {}, "finish"), {
          status: 200,
          body: { accepted: true },
        });
        assert.equal((await read()).skippedVideoKeys.size, 0, "no measurement is neutral");
        assert.equal(
          (await request({ ...payload, playback_reliable: "true" }, {}, "finish")).status,
          400,
        );
        assert.deepEqual(await request({ ...payload, playback_reliable: true }, {}, "finish"), {
          status: 200,
          body: { accepted: true },
        });
        assert.equal(
          (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id } }))
            .playback_reliable,
          false,
          "a retry must not upgrade a legacy closure into reliable evidence",
        );
        for (const extra of [{ closed: true }, { skipped: true }, { stateId: randomUUID() }])
          assert.equal((await request({ ...payload, ...extra }, {}, "finish")).status, 400);
        for (const extra of [
          { measurement_allowed: false },
          { visitor_id: visitorId },
          { session_id: randomUUID() },
        ])
          assert.deepEqual(await request({ ...payload, ...extra }, {}, "finish"), {
            status: 200,
            body: { accepted: false },
          });
        for (const flag of flags) {
          process.env[flag] = "false";
          assert.equal((await request(payload, {}, "finish")).status, 204);
          process.env[flag] = "true";
        }
        const measure = (ms: number) =>
          tracking.heartbeat(other, {
            exposureId: id,
            intervals: [
              {
                startMs: 0,
                endMs: ms,
                mediaStartMs: 0,
                mediaEndMs: ms,
                playbackRate: 1,
                visibleFraction: 0.8,
                playing: true,
                buffering: false,
                documentVisible: true,
              },
            ],
          });
        assert.equal(await measure(1999), "updated");
        assert.equal((await read()).skippedVideoKeys.size, 0);
        assert.deepEqual(await request(payload, {}, "finish"), {
          status: 200,
          body: { accepted: true },
        });
        assert.deepEqual(await request(payload, {}, "finish"), {
          status: 200,
          body: { accepted: true },
        });
        assert.equal((await read()).skippedVideoKeys.size, 1);
        assert.equal(await measure(5000), "updated");
        assert.equal((await read()).seenVideoKeys.size, 1);
        assert.equal((await read()).skippedVideoKeys.size, 0);
        assert.equal(
          await new DistributionLearningReset(db).reset({ visitorId: otherVisitor, sessionId }),
          true,
        );
        await request(payload, {}, "finish");
        assert.equal((await read()).seenVideoKeys.size, 0, "late closure does not undo reset");
        await db.distribution_learning_boundary.deleteMany({
          where: { visitor_key: `v:${otherVisitor}` },
        });
      },
    );
    await t.test("close HTTP is inert with either feature flag disabled", async () => {
      const state = await seed();
      for (const flag of flags) {
        process.env[flag] = "false";
        assert.deepEqual(await request(body(state)), { status: 204, body: null });
        process.env[flag] = "true";
      }
      assert.deepEqual(await states.read(viewer, context, state.id), state);
    });
    await t.test(
      "close rejects missing consent, unresolved identity, sessions and foreign owners",
      async () => {
        const state = await seed();
        for (const data of [
          { ...body(state), measurement_allowed: false },
          { ...body(state), session_id: randomUUID() },
          { ...body(state), visitor_id: otherVisitor },
          { ...body(state), stateId: randomUUID() },
        ])
          assert.deepEqual(await request(data), { status: 200, body: { accepted: false } });
        assert.deepEqual(await request(body(state), { Authorization: "invalid" }), {
          status: 200,
          body: { accepted: false },
        });
        assert.deepEqual(await states.read(viewer, context, state.id), state);
      },
    );
    await t.test("close refuses client counters, booleans and malformed revisions", async () => {
      const state = await seed();
      for (const extension of [
        { interested: true },
        { closed: true },
        { weakBatches: 1 },
        { revision: -1 },
        { revision: 0.5 },
        { revision: 2_147_483_647 },
      ]) {
        assert.deepEqual(await request({ ...body(state), ...extension }), {
          status: 400,
          body: { accepted: false },
        });
      }
    });
    await t.test("unmeasured closure is idempotent but never means rejection", async () => {
      const state = await seed();
      assert.deepEqual(await request(body(state)), {
        status: 200,
        body: { accepted: true, revision: 1 },
      });
      assert.deepEqual(await request(body(state)), {
        status: 200,
        body: { accepted: true, revision: 1 },
      });
      assert.deepEqual(await request(body(state, 0, 9)), {
        status: 409,
        body: { accepted: false },
      });
      assert.deepEqual(await request(body(state, 1, 1)), {
        status: 200,
        body: { accepted: true, revision: 2 },
      });
      const current = await states.read(viewer, context, state.id);
      assert.ok(current);
      assert.ok(current.members.every((m) => m.closed));
      assert.deepEqual(current.history, state.history);
      assert.equal((await flow.advance(viewer, state.id, 2, input)).status, "exhausted");
      assert.equal(
        await db.distribution_video_exposure.count({
          where: {
            id: { in: state.members.map((m) => m.exposureId) },
            qualified: true,
          },
        }),
        0,
      );
    });
    await t.test("concurrent closes preserve both observations after revision retry", async () => {
      const state = await seed();
      const results = await Promise.all([request(body(state)), request(body(state, 1))]);
      assert.equal(results.filter((r) => r.status === 200).length, 1);
      assert.equal(results.filter((r) => r.status === 409).length, 1);
      const loser = results.findIndex((r) => r.status === 409);
      assert.deepEqual(await request(body(state, loser, 1)), {
        status: 200,
        body: { accepted: true, revision: 2 },
      });
      const current = await states.read(viewer, context, state.id);
      assert.ok(current);
      assert.ok(current.members.every((m) => m.closed));
      assert.deepEqual(current.history, state.history);
    });
    await t.test("known weak playback advances only after both observations close", async () => {
      const state = await seed();
      for (const member of state.members) await play(member.exposureId, 1000);
      await request(body(state));
      assert.deepEqual(await flow.advance(viewer, state.id, 1, input), { status: "pending" });
      assert.deepEqual(await request(body(state, 1)), { status: 409, body: { accepted: false } });
      await request(body(state, 1, 1));
      assert.equal((await flow.advance(viewer, state.id, 2, input)).status, "exhausted");
      const current = await states.read(viewer, context, state.id);
      assert.deepEqual(await request(body(state)), { status: 200, body: { accepted: false } });
      assert.deepEqual(await states.read(viewer, context, state.id), current);
    });
    await t.test(
      "late retention and profile evidence override closure before advancing",
      async () => {
        const state = await seed();
        await request(body(state));
        await request(body(state, 1, 1));
        await play(state.members[0].exposureId, 15_000);
        assert.equal(
          await profiles.record(viewer, {
            exposureId: state.members[1].exposureId,
            eventId: randomUUID(),
          }),
          true,
        );
        const next = await flow.advance(viewer, state.id, 2, input);
        assert.equal(next.status, "ready");
        if (next.status !== "ready") throw new Error("Expected retained interest");
        assert.ok(next.state.members.every((m) => m.interestedBatches === 1 && !m.closed));
        assert.equal(next.state.members.length, 2);
        assert.deepEqual(await request(body(state)), { status: 200, body: { accepted: false } });
        assert.deepEqual(await states.read(viewer, context, state.id), next.state);
      },
    );
    await t.test("expired states and exposure IDs from another flow cannot be closed", async () => {
      const state = await seed();
      const other = await seed();
      assert.deepEqual(await request({ ...body(state), exposureId: other.members[0].exposureId }), {
        status: 200,
        body: { accepted: false },
      });
      await db.distribution_feed_state.update({
        where: { id: state.id },
        data: { expires_at: new Date(0) },
      });
      assert.deepEqual(await request(body(state)), { status: 200, body: { accepted: false } });
    });
  } finally {
    await db.distribution_learning_boundary.deleteMany({
      where: { visitor_key: { in: [`v:${visitorId}`, `v:${otherVisitor}`] } },
    });
    for (const [index, key] of flags.entries()) {
      if (previousFlags[index] === undefined) delete process.env[key];
      else process.env[key] = previousFlags[index];
    }
    server.close();
    await once(server, "close");
    await db.visitor_session.deleteMany({
      where: { visitor_id: { in: [visitorId, otherVisitor] } },
    });
  }
}
