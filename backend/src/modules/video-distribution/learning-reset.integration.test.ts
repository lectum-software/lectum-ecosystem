import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { exposureContextKey } from "./exposure-context";
import { exposureVideoKey } from "./exposure-video-identity";
import { feedCandidateKey } from "./feed-batch-service";
import type { FeedVideoCandidate } from "./feed-candidates-repository";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import { DistributionLearningReset } from "./learning-reset-repository";

test("learning reset isolates ownership and preserves statistics in real PostgreSQL", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const { distributionResetLearningRoutes } = await import(
    "@/modules/api/public/analytics/distribution-exposure/reset-learning"
  );
  const { getJwtSecret, JWT_ALGORITHM } = await import(
    "@/modules/api/middlewares/_auth/utils/jwt-secret"
  );
  const users = [randomUUID(), randomUUID(), randomUUID()];
  const [account, other, professional] = users;
  const activations = [randomUUID(), randomUUID()];
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const alias = randomUUID();
  const device = randomUUID();
  const prefsId = randomUUID();
  const service = new DistributionLearningReset(db);
  const states = new DistributionFeedStateRepository(db, activations[0], async () => true);
  const viewer = { userId: account, visitorKey: null, measurementAllowed: true };
  const context = { surface: "home" as const, communitySlug: null };
  const candidate: FeedVideoCandidate = {
    professionalId: professional,
    postId: randomUUID(),
    replyId: null,
    mediaId: null,
    mediaUrl: videoAssetPlaybackReference(randomUUID()),
    communitySlug: "qa",
    kind: "original",
  };
  const exposureId = randomUUID();
  const member = {
    professionalId: professional,
    videoId: feedCandidateKey(candidate),
    exposureId,
    interestedBatches: 2,
    weakBatches: 0,
    closed: false,
    candidate,
  };
  const app = express();
  app.use(express.json());
  app.use("/reset", distributionResetLearningRoutes(db));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/reset`;
  const request = (body: unknown, token?: string) =>
    fetch(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}`, "x-device": device } : {}),
      },
      signal: AbortSignal.timeout(15000),
    });
  const createState = async (key: string, actor: string | null, activation = activations[0]) =>
    db.distribution_feed_state.create({
      data: {
        id: randomUUID(),
        activation_id: activation,
        actor_user_id: actor,
        visitor_key: key,
        context_key: exposureContextKey("home", ""),
        members: [member],
        batch_number: 3,
        expires_at: new Date(Date.now() + 86400000),
        deliveries: { create: { video_id: member.videoId, post_id: candidate.postId, ordinal: 0 } },
      },
    });
  try {
    for (const id of users)
      await db.user.create({
        data: { id, name: "QA learning reset", email: `${id}@example.invalid` },
      });
    for (const id of activations) await db.distribution_activation.create({ data: { id } });
    await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });
    await db.distribution_visitor_claim.create({
      data: { visitor_key: `v:${alias}`, user_id: account },
    });
    const owned = await createState(`u:${account}`, account);
    const secondActivation = await createState(`u:${account}`, account, activations[1]);
    const claimed = await createState(`v:${alias}`, null);
    const foreign = await createState(`u:${other}`, other);
    const guest = await createState(`v:${visitorId}`, null);
    await db.distribution_video_exposure.create({
      data: {
        id: exposureId,
        activation_id: activations[0],
        professional_id: professional,
        actor_user_id: account,
        visitor_key: `u:${account}`,
        video_key: exposureVideoKey(candidate),
        context_key: exposureContextKey("home", "qa"),
        issued_at: new Date(),
        qualified: true,
        effective_ms: 60000,
        retention_tier: 100,
      },
    });
    await db.user_background.create({
      data: {
        id: prefsId,
        user_id: account,
        type: "content_theme_preferences_v1",
        data: { action: "select", communityIds: ["qa-explicit"] },
      },
    });
    const contact = await db.contact_request.create({
      data: {
        user_id: account,
        psychologist_id: professional,
        distribution_confirmed: true,
        distribution_exposure_id: exposureId,
        channel: "whatsapp",
      },
    });
    const result = await db.distribution_contact_result.create({
      data: {
        activation_id: activations[0],
        professional_id: professional,
        actor_user_id: account,
        visitor_key: `u:${account}`,
        first_contact_at: contact.createdAt,
        source_contact_id: contact.id,
      },
    });
    const exposure = await db.distribution_video_exposure.findUnique({ where: { id: exposureId } });
    const freshMember = async () => {
      assert.ok(exposure);
      const boundary = await db.distribution_learning_boundary.findUniqueOrThrow({
        where: { visitor_key: `u:${account}` },
      });
      const row = await db.distribution_video_exposure.create({
        data: {
          ...exposure,
          id: randomUUID(),
          issued_at: new Date(boundary.reset_at.getTime() + 1),
        },
      });
      return { ...member, exposureId: row.id, interestedBatches: 0 };
    };
    const preferences = await db.user_background.findUnique({ where: { id: prefsId } });
    const token = jwt.sign(
      {
        id: account,
        email: `${account}@example.invalid`,
        type: "user",
        device_id: device,
      },
      getJwtSecret(),
      { algorithm: JWT_ALGORITHM, expiresIn: "5m" },
    );
    await db.user_token.create({ data: { user_id: account, device_id: device, token } });

    await t.test("anonymous and unresolved credentials cannot choose a user", async () => {
      assert.equal((await request({})).status, 401);
      assert.equal((await request({ userId: other }, token)).status, 400);
      assert.equal(
        (await request({ visitor_id: visitorId, session_id: randomUUID() })).status,
        403,
      );
      assert.equal(
        (await request({ visitor_id: visitorId, session_id: sessionId }, "invalid")).status,
        401,
      );
      assert.equal(
        (await db.distribution_feed_state.findUniqueOrThrow({ where: { id: guest.id } }))
          .batch_number,
        3,
      );
    });
    await t.test(
      "verified guest resets only itself and cannot reset a claimed browser",
      async () => {
        const response = await request({ visitor_id: visitorId, session_id: sessionId });
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { accepted: true });
        assert.equal(await service.reset({ visitorId: alias, sessionId }), false);
        assert.equal(
          (
            await db.distribution_feed_state.findUniqueOrThrow({ where: { id: guest.id } })
          ).expires_at.getTime(),
          0,
        );
        assert.equal(
          (await db.distribution_feed_state.findUniqueOrThrow({ where: { id: owned.id } }))
            .batch_number,
          3,
        );
      },
    );
    await t.test(
      "account reset clears all contexts/activations without requiring consent",
      async () => {
        assert.equal(
          (await states.read(viewer, context, owned.id))?.members[0].interestedBatches,
          2,
        );
        const response = await request({}, token);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("cache-control"), "private, no-store");
        assert.deepEqual(await response.json(), { accepted: true });
        for (const id of [owned.id, secondActivation.id, claimed.id]) {
          const row = await db.distribution_feed_state.findUniqueOrThrow({ where: { id } });
          assert.deepEqual(row.members, []);
          assert.equal(row.expires_at.getTime(), 0);
          assert.equal(await db.distribution_feed_delivery.count({ where: { state_id: id } }), 0);
        }
        assert.deepEqual(
          await db.distribution_feed_state.findUnique({ where: { id: foreign.id } }),
          foreign,
        );
        assert.equal(await states.read(viewer, context, owned.id), null);
        assert.equal(await states.replace(viewer, context, owned.id, 0, [member]), null);
        assert.equal(await states.create(viewer, context, [member], owned.id), null);
        assert.deepEqual(await states.closeObservation(viewer, owned.id, 0, exposureId), {
          status: "unavailable",
        });
        assert.equal(await states.create(viewer, context, [member]), null);
        assert.ok(await states.create(viewer, context, [await freshMember()]));
        assert.equal(await service.reset({ userId: account }), true);
      },
    );
    await t.test(
      "contacts, measurements, explicit choices and identity claims survive unchanged",
      async () => {
        assert.deepEqual(
          await db.distribution_video_exposure.findUnique({ where: { id: exposureId } }),
          exposure,
        );
        assert.deepEqual(
          await db.contact_request.findUnique({ where: { id: contact.id } }),
          contact,
        );
        assert.deepEqual(
          await db.distribution_contact_result.findUnique({ where: { id: result.id } }),
          result,
        );
        assert.deepEqual(
          await db.user_background.findUnique({ where: { id: prefsId } }),
          preferences,
        );
        assert.equal(
          (
            await db.distribution_visitor_claim.findUniqueOrThrow({
              where: { visitor_key: `v:${alias}` },
            })
          ).user_id,
          account,
        );
        assert.equal(await db.marketing_consent.count({ where: { user_id: account } }), 0);
      },
    );
    await t.test("reset racing an advance cannot leave learned state readable", async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        const fresh = await freshMember();
        const active = await states.create(viewer, context, [fresh]);
        assert.ok(active);
        const [reset] = await Promise.allSettled([
          service.reset({ userId: account }),
          states.replace(viewer, context, active.id, 0, [fresh]),
        ]);
        assert.equal(reset.status, "fulfilled");
        if (reset.status === "fulfilled") assert.equal(reset.value, true);
        assert.equal(await states.read(viewer, context, active.id), null);
        assert.equal(
          await db.distribution_feed_delivery.count({ where: { state_id: active.id } }),
          0,
        );
      }
    });
    await db.user.update({ where: { id: account }, data: { active: false } });
    assert.equal(await service.reset({ userId: account }), false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.distribution_feed_state.deleteMany({ where: { activation_id: { in: activations } } });
    await db.distribution_contact_result.deleteMany({
      where: { activation_id: { in: activations } },
    });
    await db.contact_request.deleteMany({ where: { user_id: { in: users } } });
    await db.distribution_video_exposure.deleteMany({
      where: { activation_id: { in: activations } },
    });
    await db.distribution_activation.deleteMany({ where: { id: { in: activations } } });
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
    await db.distribution_learning_boundary.deleteMany({
      where: { visitor_key: `v:${visitorId}` },
    });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
