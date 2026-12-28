import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import type { TestContext } from "node:test";
import { pathToFileURL } from "node:url";
import express from "express";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { generateToken } from "@/modules/api/middlewares/_auth/utils/generateToken";
import { FavoriteRepository } from "@/modules/api/private/patient/favorites/repositories/FavoriteRepository";
import { PostEngagementRepository } from "@/modules/api/private/posts/repositories/queries/PostEngagementRepository";
import { PostReplyStateRepository } from "@/modules/api/private/posts/repositories/queries/PostReplyStateRepository";
import { PostStateRepository } from "@/modules/api/private/posts/repositories/queries/PostStateRepository";
import { distributionExposureRoutes } from "@/modules/api/public/analytics/distribution-exposure";
import { MARKETING_CONSENT_POLICY } from "@/modules/marketing/consent-policy";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import {
  DistributionFeedCandidatesRepository,
  type FeedVideoCandidate,
} from "./feed-candidates-repository";
import { DistributionVideoActions } from "./video-action-service";

export async function verifyVideoActions(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionalId: string,
) {
  const actorId = randomUUID();
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const deviceId = randomUUID();
  const token = generateToken(
    { id: actorId, email: `${actorId}@example.invalid` },
    "user",
    deviceId,
  );
  const flags = ["VIDEO_DISTRIBUTION_EXPOSURES_ENABLED", "VIDEO_DISTRIBUTION_RESULTS_ENABLED"];
  const previous = flags.map((flag) => process.env[flag]);
  const catalog = new DistributionFeedCandidatesRepository(db);
  const original = (await catalog.page({ professionalId, kind: "original" })).candidates[0];
  const reply = (await catalog.page({ professionalId, kind: "response" })).candidates[0];
  assert.ok(original && reply);
  const viewer = { userId: actorId, visitorKey: visitorId, measurementAllowed: true };
  const tracking = new DistributionExposureTracking(db, activationId);
  const actions = new DistributionVideoActions(db, activationId);
  const issue = async (candidate: FeedVideoCandidate, issuedAt = new Date()) => {
    const id = randomUUID();
    assert.deepEqual(
      await tracking.issue(viewer, { ...candidate, id, issuedAt, surface: "home" }),
      { exposureId: id },
    );
    return id;
  };
  const app = express();
  app.use(express.json());
  app.use("/exposure", distributionExposureRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (
    body: Record<string, unknown>,
    credentials: Record<string, string> = {
      authorization: `Bearer ${token}`,
      "x-device": deviceId,
    },
  ) =>
    fetch(`${origin}/exposure/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...credentials },
      body: JSON.stringify({
        visitor_id: visitorId,
        session_id: sessionId,
        measurement_allowed: true,
        ...body,
      }),
      signal: AbortSignal.timeout(10000),
    });
  const count = () =>
    db.distribution_video_action.count({ where: { exposure: { actor_user_id: actorId } } });
  try {
    flags.forEach((flag) => {
      process.env[flag] = "true";
    });
    await db.user.create({
      data: {
        id: actorId,
        name: "Action attribution QA",
        email: `${actorId}@example.invalid`,
        role: "paciente",
        confirmed: true,
      },
    });
    await db.user_token.create({ data: { user_id: actorId, device_id: deviceId, token } });
    await db.marketing_consent.create({
      data: {
        user_id: actorId,
        revision: 1,
        document_version: MARKETING_CONSENT_POLICY.documentVersion,
        granted_at: new Date(Date.now() - 1000),
        expires_at: new Date(Date.now() + 3600000),
      },
    });
    await db.visitor_session.create({
      data: { visitor_id: visitorId, session_id: sessionId, user_id: actorId },
    });
    const first = await issue(original);
    const second = await issue(original);
    const replyExposure = await issue(reply);
    const auth = { id: actorId };
    const engagement = new PostEngagementRepository();

    await t.test(
      "HTTP refuses unperformed actions, invented scores and foreign identities",
      async () => {
        assert.deepEqual(await (await request({ exposureId: first, action: "useful" })).json(), {
          accepted: false,
        });
        assert.equal(
          (await request({ exposureId: first, action: "useful", weight: 10 })).status,
          400,
        );
        assert.equal((await request({ exposureId: first, action: "validWhatsapp" })).status, 400);
        assert.deepEqual(await (await request({ exposureId: first, action: "save" }, {})).json(), {
          accepted: false,
        });
        assert.deepEqual(
          await (
            await request({ exposureId: first, action: "save" }, { authorization: "invalid" })
          ).json(),
          { accepted: false },
        );
        assert.equal(
          await actions.record(
            { ...viewer, userId: professionalId },
            { exposureId: first, action: "save" },
          ),
          false,
        );
        assert.equal(
          await actions.record(
            { ...viewer, measurementAllowed: false },
            { exposureId: first, action: "save" },
          ),
          false,
        );
        assert.equal(await count(), 0);
      },
    );

    await t.test(
      "frontend confirmations reach authenticated HTTP after all four real mutations",
      async () => {
        const moduleUrl = pathToFileURL(
          resolve(
            process.cwd(),
            "../frontend/src/components/analytics/distribution-video-action-transport.ts",
          ),
        ).href;
        const { createDistributionVideoActionTransport } = await import(moduleUrl);
        const statuses: number[] = [];
        const transport = createDistributionVideoActionTransport({
          context: () => ({
            scope: "account-consent",
            visitor_id: visitorId,
            session_id: sessionId,
          }),
          timeoutMs: 10_000,
          send: async (body: Record<string, unknown>) => {
            const response = await request(body);
            statuses.push(response.status);
            assert.deepEqual(await response.json(), { accepted: true });
          },
        });
        const confirmations = ["useful", "save", "share", "favoriteProfessional"].map((action) =>
          transport.prepare(first, action),
        );
        assert.equal(
          (await engagement.vote({ auth, p: { id: original.postId }, b: { value: 1 } })).kind,
          "ok",
        );
        assert.equal(
          (await new PostStateRepository().save({ auth, p: { id: original.postId } })).kind,
          "ok",
        );
        assert.equal(
          (
            await engagement.share({
              auth,
              p: { id: original.postId },
              b: { channel: "web_share" },
            })
          ).kind,
          "ok",
        );
        await new FavoriteRepository().favorite(actorId, professionalId);
        for (const confirm of confirmations) await confirm(true);
        assert.deepEqual(statuses, [200, 200, 200, 200]);
        assert.equal(await count(), 4);
        const exposure = await db.distribution_video_exposure.findUniqueOrThrow({
          where: { id: first },
        });
        assert.equal(exposure.qualified, false);
        assert.equal(exposure.effective_ms, 0);
      },
    );

    await t.test(
      "concurrent retries and a second delivery cannot multiply a source revision",
      async () => {
        assert.deepEqual(
          await Promise.all(
            Array.from({ length: 6 }, () =>
              actions.record(viewer, { exposureId: first, action: "save" }),
            ),
          ),
          Array(6).fill(true),
        );
        for (const action of ["useful", "save", "share", "favoriteProfessional"] as const)
          assert.equal(await actions.record(viewer, { exposureId: second, action }), false);
        assert.equal(await count(), 4);
      },
    );

    await t.test("reply actions are independent from the original post", async () => {
      for (const action of ["useful", "save", "share"] as const)
        assert.equal(await actions.record(viewer, { exposureId: replyExposure, action }), false);
      assert.equal(
        (
          await engagement.vote({
            auth,
            p: { id: reply.postId },
            b: { value: 1, replyId: reply.replyId! },
          })
        ).kind,
        "ok",
      );
      assert.equal(
        (
          await new PostReplyStateRepository().saveReply({
            auth,
            p: { id: reply.postId, replyId: reply.replyId! },
          })
        ).kind,
        "ok",
      );
      assert.equal(
        (
          await engagement.share({
            auth,
            p: { id: reply.postId, replyId: reply.replyId! },
            b: { channel: "clipboard" },
          })
        ).kind,
        "ok",
      );
      for (const action of ["useful", "save", "share"] as const)
        assert.equal(await actions.record(viewer, { exposureId: replyExposure, action }), true);
      assert.equal(await count(), 7);
    });

    await t.test(
      "actions before a delivery or dated in the future cannot be attributed",
      async () => {
        const late = await issue(original, new Date());
        for (const action of ["useful", "save", "share", "favoriteProfessional"] as const)
          assert.equal(await actions.record(viewer, { exposureId: late, action }), false);
        const vote = await db.post_vote.findFirstOrThrow({
          where: { user_id: actorId, post_id: original.postId },
        });
        await db.post_vote.update({
          where: { id: vote.id },
          data: { updatedAt: new Date(Date.now() + 3600000) },
        });
        assert.equal(await actions.record(viewer, { exposureId: late, action: "useful" }), false);
        await db.post_vote.update({ where: { id: vote.id }, data: { updatedAt: vote.updatedAt } });
      },
    );

    await t.test("concurrent competing deliveries credit exactly one source", async () => {
      const left = await issue(original);
      const right = await issue(original);
      // Separate persisted share event, without external delivery or provider calls.
      await db.post_share.create({
        data: {
          user_id: actorId,
          post_id: original.postId,
          target_type: "post",
          channel: "web_share",
        },
      });
      const results = await Promise.all(
        [left, right].map((exposureId) => actions.record(viewer, { exposureId, action: "share" })),
      );
      assert.equal(results.filter(Boolean).length, 1);
      assert.equal(await count(), 8);
    });

    await t.test(
      "revocation, wrong session, disabled collection and removed media reject attribution",
      async () => {
        const body = { exposureId: first, action: "save" };
        assert.deepEqual(await (await request({ ...body, measurement_allowed: false })).json(), {
          accepted: false,
        });
        assert.deepEqual(await (await request({ ...body, session_id: randomUUID() })).json(), {
          accepted: false,
        });
        await db.marketing_consent.update({
          where: { user_id: actorId },
          data: { revoked_at: new Date() },
        });
        assert.deepEqual(await (await request(body)).json(), { accepted: false });
        await db.marketing_consent.update({
          where: { user_id: actorId },
          data: { revoked_at: null },
        });
        for (const flag of flags) {
          process.env[flag] = "false";
          assert.equal((await request(body)).status, 204);
          process.env[flag] = "true";
        }
        await db.community_post.update({ where: { id: original.postId }, data: { deleted: true } });
        try {
          assert.equal(await actions.record(viewer, body), false);
        } finally {
          await db.community_post.update({
            where: { id: original.postId },
            data: { deleted: false },
          });
        }
        assert.equal(await count(), 8);
      },
    );

    await t.test("negative and removed actions never create a new positive signal", async () => {
      await engagement.vote({ auth, p: { id: original.postId }, b: { value: 1 } });
      assert.equal(await actions.record(viewer, { exposureId: second, action: "useful" }), false);
      await new PostStateRepository().save({ auth, p: { id: original.postId } });
      assert.equal(await actions.record(viewer, { exposureId: second, action: "save" }), false);
      await new FavoriteRepository().unfavorite(actorId, professionalId);
      assert.equal(
        await actions.record(viewer, { exposureId: second, action: "favoriteProfessional" }),
        false,
      );
    });

    await t.test(
      "database constraints and cascade protect action identity without affecting the contact ledger",
      async () => {
        await assert.rejects(
          db.distribution_video_action.create({
            data: {
              exposure_id: first,
              action: "validWhatsapp",
              source_key: "invalid",
              occurred_at: new Date(),
            },
          }),
        );
        const contacts = await db.distribution_contact_result.count({
          where: { activation_id: activationId },
        });
        await db.distribution_video_exposure.delete({ where: { id: first } });
        assert.equal(await count(), 4);
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          contacts,
        );
      },
    );
  } finally {
    flags.forEach((flag, index) => {
      if (previous[index] === undefined) delete process.env[flag];
      else process.env[flag] = previous[index];
    });
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
    await db.user.deleteMany({ where: { id: actorId } });
  }
}
