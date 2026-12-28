import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { DistributionContactResults } from "./contact-results-repository";
import { ContactedProfessionalsRepository } from "./contacted-professionals-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { DistributionFeedBatch } from "./feed-batch-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";

test("feed catalog validates original and reply candidates before ranking", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const professionalId = randomUUID();
  const patientId = randomUUID();
  const communityId = randomUUID();
  const slug = `qa-${communityId}`;
  const planId = randomUUID();
  const activationId = randomUUID();
  const repo = new DistributionFeedCandidatesRepository(db);
  const asset = (purpose: string, context: string, status = "ready") =>
    db.video_asset.create({
      data: {
        owner_id: professionalId,
        purpose,
        context_id: context,
        status,
        provider_uid: randomUUID(),
        mime_type: "video/mp4",
        size_bytes: 100,
        upload_expires_at: new Date(),
      },
    });
  const originals = (afterId?: string, limit = 50, communitySlug?: string) =>
    repo.page({
      professionalId,
      kind: "original",
      afterId,
      limit,
      communitySlug,
    });
  const responses = () => repo.page({ professionalId, kind: "response" });
  try {
    await db.subscription_plan.create({ data: { id: planId, slug: `qa-${planId}`, name: "QA" } });
    await db.community.create({ data: { id: communityId, slug, name: "QA candidates" } });
    await db.user.create({
      data: { id: patientId, name: "QA", role: "paciente", email: `${patientId}@example.invalid` },
    });
    const user = await db.user.create({
      data: {
        id: professionalId,
        name: "QA",
        role: "psicologo",
        email: `${professionalId}@example.invalid`,
        psychologist_profile: {
          create: {
            published: true,
            crp_status: "aprovado",
            subscriptions: { create: { plan_id: planId, status: "ativa" } },
          },
        },
      },
      include: { psychologist_profile: true },
    });
    const blockedAsset = await asset("community_post", slug, "processing");
    const oldAsset = await asset("community_post", slug);
    const postPrefix = randomUUID();
    const blockedPost = await db.community_post.create({
      data: {
        id: `${postPrefix}-a`,
        author_id: professionalId,
        community_id: communityId,
        title: "QA",
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(blockedAsset.id),
        upvotes_count: 100,
      },
    });
    const oldPost = await db.community_post.create({
      data: {
        id: `${postPrefix}-b`,
        author_id: professionalId,
        community_id: communityId,
        title: "QA",
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(oldAsset.id),
        createdAt: new Date("2020-01-01"),
      },
    });
    const patientPost = await db.community_post.create({
      data: {
        author_id: patientId,
        community_id: communityId,
        title: "QA",
        content: "QA",
      },
    });
    const parent = await db.post_reply.create({
      data: {
        author_id: patientId,
        post_id: patientPost.id,
        content: "QA",
      },
    });
    const replyAsset = await asset("community_reply", patientPost.id);
    const reply = await db.post_reply.create({
      data: {
        author_id: professionalId,
        post_id: patientPost.id,
        parent_reply_id: parent.id,
        content: "QA",
        media_type: "video",
        media_url: videoAssetPlaybackReference(replyAsset.id),
      },
    });

    await t.test(
      "keyset crosses an unavailable page and keeps old videos regardless of votes",
      async () => {
        const first = await originals(undefined, 1);
        assert.deepEqual(first.candidates, []);
        assert.equal(first.nextAfterId, blockedPost.id);
        const second = await originals(first.nextAfterId!, 1);
        assert.deepEqual(
          second.candidates.map((item) => item.postId),
          [oldPost.id],
        );
        assert.equal(second.nextAfterId, null);
        assert.equal(second.candidates[0].mediaId, null);
        assert.equal((await originals(undefined, 50, "other-community")).candidates.length, 0);
        assert.equal((await originals(undefined, 50, slug)).candidates.length, 1);
      },
    );
    await t.test("media items supersede legacy media and preserve their identity", async () => {
      const image = await db.community_post_media.create({
        data: {
          post_id: oldPost.id,
          media_url: "https://example.invalid/image.jpg",
          media_type: "image",
        },
      });
      assert.equal((await originals()).candidates.length, 0);
      const media = await db.community_post_media.create({
        data: {
          post_id: oldPost.id,
          media_url: videoAssetPlaybackReference(oldAsset.id),
          media_type: "video",
          position: 1,
        },
      });
      assert.equal((await originals()).candidates[0].mediaId, media.id);
      await db.community_post_media.deleteMany({ where: { id: { in: [image.id, media.id] } } });
    });
    await t.test(
      "nested replies require every ancestor to remain visible in the same post",
      async () => {
        assert.equal((await responses()).candidates[0].replyId, reply.id);
        await db.post_reply.update({ where: { id: parent.id }, data: { deleted: true } });
        assert.equal((await responses()).candidates.length, 0);
        await db.post_reply.update({
          where: { id: parent.id },
          data: { deleted: false, post_id: oldPost.id },
        });
        assert.equal((await responses()).candidates.length, 0);
        await db.post_reply.update({
          where: { id: parent.id },
          data: { post_id: patientPost.id, parent_reply_id: reply.id },
        });
        assert.equal((await responses()).candidates.length, 0, "cycles fail closed");
        await db.post_reply.update({ where: { id: parent.id }, data: { parent_reply_id: null } });
        await db.user.update({ where: { id: patientId }, data: { active: false } });
        assert.equal((await responses()).candidates.length, 0);
        await db.user.update({ where: { id: patientId }, data: { active: true } });
        assert.equal((await responses()).candidates.length, 1);
      },
    );
    await t.test(
      "asset ownership, purpose, context, provider, deletion and readiness are checked",
      async () => {
        for (const data of [
          { owner_id: patientId },
          { context_id: oldPost.id },
          { purpose: "community_post" },
          { status: "processing" },
          { deleted: true },
          { provider: "other" },
        ]) {
          await db.video_asset.update({ where: { id: replyAsset.id }, data });
          assert.equal((await responses()).candidates.length, 0);
          await db.video_asset.update({
            where: { id: replyAsset.id },
            data: {
              owner_id: professionalId,
              context_id: patientPost.id,
              purpose: "community_reply",
              status: "ready",
              deleted: false,
              provider: "cloudflare_stream",
            },
          });
        }
        await db.video_asset.update({
          where: { id: oldAsset.id },
          data: { context_id: oldPost.id },
        });
        assert.equal(
          (await originals()).candidates.length,
          0,
          "original uses community slug, not post id",
        );
        await db.video_asset.update({ where: { id: oldAsset.id }, data: { context_id: slug } });
      },
    );
    await t.test(
      "current publication and professional eligibility apply to both sources",
      async () => {
        await db.community.update({ where: { id: communityId }, data: { active: false } });
        assert.equal((await originals()).candidates.length, 0);
        assert.equal((await responses()).candidates.length, 0);
        await db.community.update({ where: { id: communityId }, data: { active: true } });
        await db.psychologist_profile.update({
          where: { id: user.psychologist_profile!.id },
          data: { crp_status: "rejeitado" },
        });
        assert.equal((await originals()).candidates.length, 0);
        assert.equal((await responses()).candidates.length, 0);
        await db.psychologist_profile.update({
          where: { id: user.psychologist_profile!.id },
          data: { crp_status: "aprovado" },
        });
        await db.community_post.update({
          where: { id: patientPost.id },
          data: { status: "bloqueado" },
        });
        assert.equal((await responses()).candidates.length, 0);
        await db.community_post.update({
          where: { id: patientPost.id },
          data: { status: "publicado" },
        });
        assert.equal((await responses()).candidates.length, 1);
      },
    );
    await t.test("unknown assets and foreign legacy URLs never become candidates", async () => {
      for (const media_url of [
        videoAssetPlaybackReference(randomUUID()),
        "https://example.invalid/video.mp4",
      ]) {
        await db.post_reply.update({ where: { id: reply.id }, data: { media_url } });
        assert.equal((await responses()).candidates.length, 0);
      }
      await db.post_reply.update({
        where: { id: reply.id },
        data: { media_url: videoAssetPlaybackReference(replyAsset.id) },
      });
      assert.equal((await responses()).candidates.length, 1);
    });
    await t.test(
      "real queue, catalog and pending contact compose a batch without re-enrollment",
      async () => {
        const service = new DistributionFeedBatch(
          new DistributionContactResults(db, activationId),
          repo,
          new ContactedProfessionalsRepository(db, activationId, async () => true),
          // Explicit test order: production classification is a separate dependency.
          async (rows) => rows.map(({ key }) => key),
        );
        const viewer = { userId: patientId, visitorKey: null, measurementAllowed: true };
        const request = {
          professionalIds: [professionalId],
          communitySlug: slug,
          previous: [],
          seenVideoIds: new Set<string>(),
          skippedVideoIds: new Set<string>(),
          hiddenProfessionalIds: new Set<string>(),
          recentPostIds: [],
        };
        assert.equal((await service.next(viewer, request)).status, "disabled");
        await db.distribution_activation.create({ data: { id: activationId } });
        await db.distribution_initial_position.create({
          data: {
            professional_id: professionalId,
            activation_id: activationId,
            position: 0,
          },
        });
        const first = await service.next(viewer, request);
        assert.equal(first.status, "ready");
        assert.equal(first.members.length, 1);
        assert.equal(first.members[0].professionalId, professionalId);
        if (first.status === "ready") assert.equal(first.members[0].candidate.postId, oldPost.id);
        const next = await service.next(viewer, {
          ...request,
          seenVideoIds: new Set([first.members[0].videoId]),
          previous: [
            { professionalId, interestedBatches: 0, weakBatches: 0, signal: "interested" },
          ],
        });
        assert.equal(next.members[0].reason, "continuation");
        if (next.status === "ready") assert.equal(next.members[0].candidate.replyId, reply.id);
        await db.contact_request.create({
          data: {
            psychologist_id: professionalId,
            user_id: patientId,
            distribution_confirmed: true,
          },
        });
        assert.deepEqual(await service.next(viewer, request), { status: "ready", members: [] });
      },
    );
    await t.test(
      "issued exposure admits only its viewer and unchanged eligible media",
      async () => {
        await db.video_asset.update({
          where: { id: replyAsset.id },
          data: { duration_seconds: 10 },
        });
        const issuedAt = new Date();
        const now = new Date(issuedAt.getTime() + 10_000);
        const tracking = new DistributionExposureTracking(
          db,
          activationId,
          async () => true,
          () => now,
        );
        const viewer = { userId: patientId, visitorKey: null, measurementAllowed: true };
        const candidate = (await responses()).candidates[0];
        const delivery = { ...candidate, id: randomUUID(), issuedAt, surface: "post" as const };
        assert.equal(
          await tracking.issue({ ...viewer, measurementAllowed: false }, delivery),
          null,
        );
        assert.equal(await tracking.issue(viewer, { ...delivery, postId: oldPost.id }), null);
        assert.equal(
          await tracking.issue(viewer, { ...delivery, professionalId: patientId }),
          null,
        );
        for (const issued of await Promise.all(
          Array.from({ length: 4 }, () => tracking.issue(viewer, delivery)),
        ))
          assert.deepEqual(issued, { exposureId: delivery.id });
        assert.equal(
          await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
          1,
        );
        const body = {
          exposureId: delivery.id,
          intervals: [
            {
              startMs: 0,
              endMs: 5000,
              visibleFraction: 0.8,
              playing: true,
              buffering: false,
              documentVisible: true,
            },
          ],
        };
        assert.equal(await tracking.heartbeat(viewer, body), "updated");
        assert.equal(await tracking.heartbeat(viewer, body), "unchanged");
        const retainedBody = {
          ...body,
          intervals: body.intervals.map((interval) => ({
            ...interval,
            mediaStartMs: 0,
            mediaEndMs: 5000,
            playbackRate: 1,
          })),
        };
        assert.equal(await tracking.heartbeat(viewer, retainedBody), "updated");
        assert.equal(await tracking.heartbeat(viewer, retainedBody), "unchanged");
        const retainedRow = await db.distribution_video_exposure.findUniqueOrThrow({
          where: { id: delivery.id },
        });
        assert.equal(retainedRow.duration_ms, 10000);
        assert.equal(retainedRow.unique_watched_ms, 5000);
        assert.equal(retainedRow.retention_tier, 50);
        assert.equal(
          await tracking.heartbeat(viewer, {
            ...retainedBody,
            intervals: [{ ...retainedBody.intervals[0], mediaEndMs: 10001 }],
          }),
          "invalid",
        );
        assert.equal(await tracking.heartbeat(viewer, { ...body, professionalId }), "invalid");
        assert.equal(
          await tracking.heartbeat(viewer, { ...body, exposureId: randomUUID() }),
          "unavailable",
        );
        assert.equal(
          await tracking.heartbeat(
            { userId: null, visitorKey: randomUUID(), measurementAllowed: true },
            body,
          ),
          "unavailable",
        );
        assert.equal(
          await tracking.heartbeat(viewer, {
            ...body,
            intervals: [{ ...body.intervals[0], endMs: 10_001 }],
          }),
          "invalid",
        );
        const denied = new DistributionExposureTracking(
          db,
          activationId,
          async () => false,
          () => now,
        );
        assert.equal(await denied.heartbeat(viewer, body), "not-permitted");
        await db.video_asset.update({
          where: { id: replyAsset.id },
          data: { status: "processing" },
        });
        assert.equal(await tracking.heartbeat(viewer, body), "unavailable");
        await db.video_asset.update({ where: { id: replyAsset.id }, data: { status: "ready" } });
        const replacement = await asset("community_reply", patientPost.id);
        await db.post_reply.update({
          where: { id: reply.id },
          data: { media_url: videoAssetPlaybackReference(replacement.id) },
        });
        assert.equal(await tracking.heartbeat(viewer, body), "unavailable");
        assert.equal(
          await tracking.issue(viewer, delivery),
          null,
          "same delivery ID cannot adopt new media",
        );
        await db.post_reply.update({
          where: { id: reply.id },
          data: { media_url: videoAssetPlaybackReference(replyAsset.id) },
        });
        await db.post_reply.update({ where: { id: parent.id }, data: { deleted: true } });
        assert.equal(await tracking.heartbeat(viewer, body), "unavailable");
        await db.post_reply.update({ where: { id: parent.id }, data: { deleted: false } });
        await db.community.update({
          where: { id: communityId },
          data: { slug: `${slug}-changed` },
        });
        assert.equal(await tracking.heartbeat(viewer, body), "unavailable");
        await db.community.update({ where: { id: communityId }, data: { slug } });
        const restarted = new DistributionExposureTracking(
          db,
          activationId,
          async () => true,
          () => now,
        );
        assert.equal(
          await restarted.heartbeat(viewer, {
            ...body,
            intervals: [{ ...body.intervals[0], endMs: 6000 }],
          }),
          "updated",
        );
        assert.equal(
          (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: delivery.id } }))
            .effective_ms,
          6000,
        );
      },
    );
    await t.test(
      "HTTP snapshots require flags, existing session and matching issued exposure",
      async () => {
        const { distributionExposureRoutes } = await import(
          "@/modules/api/public/analytics/distribution-exposure"
        );
        const previousFlags = [
          process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED,
          process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED,
        ];
        const visitorId = randomUUID();
        const sessionId = randomUUID();
        const deliveryId = randomUUID();
        const app = express();
        app.use(express.json());
        app.use("/exposure", distributionExposureRoutes(db, activationId));
        const server = app.listen(0, "127.0.0.1");
        await once(server, "listening");
        const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/exposure`;
        const payload = {
          exposureId: deliveryId,
          visitor_id: visitorId,
          session_id: sessionId,
          measurement_allowed: true,
          intervals: [
            {
              startMs: 0,
              endMs: 5000,
              visibleFraction: 0.8,
              playing: true,
              buffering: false,
              documentVisible: true,
            },
          ],
        };
        const request = (body: unknown = payload, headers = {}) =>
          fetch(base, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...headers },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(5000),
          });
        try {
          delete process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED;
          assert.equal((await request()).status, 204);
          process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED = "true";
          process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED = "true";
          assert.deepEqual(await (await request()).json(), { accepted: false });
          await db.visitor_session.create({
            data: { visitor_id: visitorId, session_id: sessionId },
          });
          const tracking = new DistributionExposureTracking(db, activationId);
          assert.deepEqual(
            await tracking.issue(
              { userId: null, visitorKey: visitorId, measurementAllowed: true },
              {
                ...(await responses()).candidates[0],
                id: deliveryId,
                issuedAt: new Date(),
                surface: "post",
              },
            ),
            { exposureId: deliveryId },
          );
          await new Promise((resolve) => setTimeout(resolve, 5100));
          assert.equal((await request({ ...payload, professionalId })).status, 400);
          assert.deepEqual(
            await (await request({ ...payload, measurement_allowed: false })).json(),
            { accepted: false },
          );
          assert.deepEqual(await (await request(payload, { Authorization: "invalid" })).json(), {
            accepted: false,
          });
          assert.deepEqual(await (await request({ ...payload, session_id: randomUUID() })).json(), {
            accepted: false,
          });
          const accepted = await request();
          assert.equal(accepted.headers.get("cache-control"), "no-store");
          assert.deepEqual(await accepted.json(), { accepted: true, retentionSupported: true });
          assert.deepEqual(await (await request()).json(), {
            accepted: true,
            retentionSupported: true,
          });
          assert.equal(
            (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: deliveryId } }))
              .effective_ms,
            5000,
          );
          await db.visitor_session.updateMany({
            where: { visitor_id: visitorId },
            data: { user_id: patientId },
          });
          assert.deepEqual(await (await request()).json(), { accepted: false });
        } finally {
          for (const [key, value] of [
            ["VIDEO_DISTRIBUTION_EXPOSURES_ENABLED", previousFlags[0]],
            ["VIDEO_DISTRIBUTION_RESULTS_ENABLED", previousFlags[1]],
          ]) {
            if (value === undefined) delete process.env[key!];
            else process.env[key!] = value;
          }
          server.closeAllConnections();
          await new Promise<void>((resolve, reject) =>
            server.close((error) => (error ? reject(error) : resolve())),
          );
          await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
        }
      },
    );
    await t.test(
      "real feed delivery issues trusted IDs and accepts cumulative playback",
      async () => {
        const { verifyFeedDelivery } = await import("./feed-delivery.integration-support");
        // The current feed highlights direct replies; nested replies are tested above.
        await db.post_reply.update({ where: { id: reply.id }, data: { parent_reply_id: null } });
        try {
          await verifyFeedDelivery(db, activationId, slug, oldPost.id, patientPost.id);
        } finally {
          await db.post_reply.update({
            where: { id: reply.id },
            data: { parent_reply_id: parent.id },
          });
        }
      },
    );
    await t.test("limits reject invalid values before querying", async () => {
      for (const limit of [0, -1, 101, 1.5, Number.NaN])
        await assert.rejects(() => originals(undefined, limit));
    });
    await t.test("conversion evidence drives the real internal batch", async (nested) => {
      const { verifyFeedConversion } = await import("./feed-conversion.integration-support");
      await verifyFeedConversion(nested, db, activationId, professionalId, slug);
    });
    await t.test("individual batch interest uses real delivery evidence", async (nested) => {
      const { verifyBatchInterest } = await import("./batch-interest.integration-support");
      await verifyBatchInterest(nested, db, activationId, professionalId, patientId, slug);
    });
    await t.test("auxiliary actions use real mutations and authenticated HTTP", async (nested) => {
      const { verifyVideoActions } = await import("./video-action.integration-support");
      await verifyVideoActions(nested, db, activationId, professionalId);
    });
  } finally {
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.community.deleteMany({ where: { id: communityId } });
    await db.user.deleteMany({ where: { id: { in: [professionalId, patientId] } } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
