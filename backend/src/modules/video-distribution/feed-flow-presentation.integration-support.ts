import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import express from "express";
import type { PrismaClient } from "@/external/generated/prisma/client";
import {
  videoAssetIdFromReference,
  videoAssetPlaybackReference,
} from "@/infra/video-stream/reference";
import { generateToken } from "@/modules/api/middlewares/_auth/utils/generateToken";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import { distributionFeedFlowRoutes } from "@/modules/api/private/community/feed-flow";
import { presentFeedFlowResult } from "@/modules/api/private/community/feed-flow-presentation";
import { MARKETING_CONSENT_POLICY } from "@/modules/marketing/consent-policy";
import { checkFrontendFeedFlow } from "../../../scripts/feed-flow-client-check.cjs";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { feedCandidateKey } from "./feed-batch-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import type { ObservedFeedMember } from "./observed-feed-batch-service";

export async function testFeedFlowPresentation(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  previous: ObservedFeedMember[],
) {
  const userId = randomUUID();
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const deviceId = randomUUID();
  const token = generateToken({ id: userId, email: `${userId}@example.invalid` }, "user", deviceId);
  const viewer = { userId, visitorKey: visitorId, measurementAllowed: true };
  const context = { surface: "home" as const, communitySlug: null };
  const [original, respondent] = previous;
  const community = await db.community.findUniqueOrThrow({
    where: { slug: original.candidate.communitySlug },
  });
  const postId = randomUUID();
  const originalId = randomUUID();
  const mediaId = randomUUID();
  const parentId = randomUUID();
  const replyId = randomUUID();
  const assetId = randomUUID();
  const flags = [
    "VIDEO_DISTRIBUTION_FEED_ENABLED",
    "VIDEO_DISTRIBUTION_EXPOSURES_ENABLED",
    "VIDEO_DISTRIBUTION_RESULTS_ENABLED",
  ];
  const oldFlags = flags.map((flag) => process.env[flag]);
  const app = express();
  app.use(express.json());
  app.use("/feed", optionalAuth, distributionFeedFlowRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    flags.forEach((flag) => {
      process.env[flag] = "true";
    });
    await db.user.create({
      data: {
        id: userId,
        email: `${userId}@example.invalid`,
        name: "Private patient identity",
        avatar: "https://example.invalid/private-avatar",
        role: "paciente",
        confirmed: true,
      },
    });
    await db.user_token.create({ data: { user_id: userId, device_id: deviceId, token } });
    await db.visitor_session.create({
      data: { visitor_id: visitorId, session_id: sessionId, user_id: userId },
    });
    await db.marketing_consent.create({
      data: {
        user_id: userId,
        document_version: MARKETING_CONSENT_POLICY.documentVersion,
        granted_at: new Date(),
        expires_at: new Date(Date.now() + 86400000),
      },
    });
    await db.community_post.create({
      data: {
        id: postId,
        community_id: community.id,
        author_id: userId,
        title: "Question",
        content: "Context",
        anonymous: true,
        media_type: "video",
        media_url: original.candidate.mediaUrl,
      },
    });
    await db.community_post.create({
      data: {
        id: originalId,
        community_id: community.id,
        author_id: original.professionalId,
        title: "Original",
        content: "Original context",
        media_type: "image",
        media_url: "https://example.invalid/image",
        media_items: {
          create: [
            { media_type: "image", media_url: "https://example.invalid/image", position: 0 },
            {
              id: mediaId,
              media_type: "video",
              media_url: original.candidate.mediaUrl,
              position: 1,
            },
          ],
        },
      },
    });
    await db.post_reply.create({
      data: { id: parentId, post_id: postId, author_id: userId, content: "Parent context" },
    });
    await db.video_asset.create({
      data: {
        id: assetId,
        owner_id: respondent.professionalId,
        purpose: "community_reply",
        context_id: postId,
        status: "ready",
        provider_uid: randomUUID(),
        mime_type: "video/mp4",
        size_bytes: 100,
        duration_seconds: 30,
        upload_expires_at: new Date(),
      },
    });
    await db.post_reply.create({
      data: {
        id: replyId,
        post_id: postId,
        parent_reply_id: parentId,
        author_id: respondent.professionalId,
        content: "Selected answer",
        media_type: "video",
        media_url: videoAssetPlaybackReference(assetId),
      },
    });
    // A more-voted root answer must not replace the queue's nested selection.
    await db.post_reply.create({
      data: {
        post_id: postId,
        author_id: original.professionalId,
        content: "Popular answer",
        media_type: "video",
        media_url: original.candidate.mediaUrl,
        upvotes_count: 500,
      },
    });
    await db.post_save.create({ data: { user_id: userId, post_id: postId } });
    await db.post_reply_save.create({ data: { user_id: userId, reply_id: replyId } });
    await db.post_vote.create({ data: { user_id: userId, post_id: postId, value: 1 } });
    await db.post_notification_mute.create({ data: { user_id: userId, post_id: postId } });
    await db.community_member.create({ data: { user_id: userId, community_id: community.id } });
    const catalog = new DistributionFeedCandidatesRepository(db);
    assert.notEqual(original.candidate.kind, "presentation");
    if (original.candidate.kind === "presentation") throw new Error("Expected original fixture");
    const candidates = [
      await catalog.lookup({ ...original.candidate, postId: originalId, mediaId }),
      await catalog.lookup({
        professionalId: respondent.professionalId,
        postId,
        replyId,
        mediaId: null,
        kind: "response",
      }),
    ];
    const members: ObservedFeedMember[] = [];
    for (const candidate of candidates) {
      assert.ok(candidate);
      const exposureId = randomUUID();
      assert.ok(
        await new DistributionExposureTracking(db, activationId).issue(viewer, {
          ...candidate,
          id: exposureId,
          issuedAt: new Date(),
          surface: "home",
        }),
      );
      members.push({
        professionalId: candidate.professionalId,
        videoId: feedCandidateKey(candidate),
        interestedBatches: 0,
        weakBatches: 0,
        closed: false,
        exposureId,
        candidate,
      });
    }
    const states = new DistributionFeedStateRepository(db, activationId);
    const state = await states.create(viewer, context, members);
    assert.ok(state);
    const result = { status: "ready" as const, state };
    const presented = async (account: string | null = userId) => {
      const dto = await presentFeedFlowResult(db, result, account);
      assert.ok("videos" in dto);
      return dto;
    };
    await t.test(
      "presentation preserves selected media, nested reply, queue order and exposure ownership",
      async () => {
        const dto = await presented();
        assert.deepEqual(
          dto.videos.map((video) => video.professionalId),
          members.map((member) => member.professionalId),
        );
        assert.equal(dto.videos[0].post.media_url, original.candidate.mediaUrl);
        assert.deepEqual(
          dto.videos[0].post.media_items.map((media) => media.id),
          [mediaId],
        );
        assert.equal(dto.videos[0].post.highlighted_professional_reply, null);
        assert.equal(dto.videos[0].post.distribution_exposure_id, members[0].exposureId);
        const answer = dto.videos[1].post;
        assert.equal(answer.highlighted_professional_reply?.id, replyId);
        assert.equal(answer.highlighted_professional_reply?.parent_content, "Parent context");
        assert.equal(
          answer.highlighted_professional_reply?.distribution_exposure_id,
          members[1].exposureId,
        );
        assert.equal(answer.distribution_exposure_id, undefined);
        assert.equal(answer.media_url, null);
        assert.equal(answer.media_items.length, 0);
        assert.notEqual(answer.author.name, "Private patient identity");
        assert.equal(answer.author.avatar, null);
        const json = JSON.stringify(dto);
        assert.equal(json.includes("@example.invalid"), false);
        assert.equal(json.includes("interestedBatches"), false);
        assert.equal(json.includes("candidate"), false);
      },
    );
    await t.test(
      "presentation keeps saved, voted, followed and muted flags private to the current account",
      async () => {
        const own = (await presented()).videos[1].post;
        assert.equal(own.saved, true);
        assert.equal(own.current_user_vote, 1);
        assert.equal(own.community.following, true);
        assert.equal(own.muted_by_current_user, true);
        assert.equal(own.highlighted_professional_reply?.saved, true);
        for (const account of [null, original.professionalId]) {
          const other = (await presented(account)).videos[1].post;
          assert.equal(other.saved, false);
          assert.equal(other.current_user_vote, null);
          assert.equal(other.community.following, false);
          assert.equal(other.muted_by_current_user, false);
          assert.equal(other.highlighted_professional_reply?.saved, false);
        }
      },
    );
    await t.test("hidden professionals do not reappear in auxiliary response avatars", async () => {
      const responseOnly = { ...result, state: { ...state, members: [members[1]] } };
      const visible = await presentFeedFlowResult(db, responseOnly, userId);
      const hidden = await presentFeedFlowResult(
        db,
        responseOnly,
        userId,
        new Set([original.professionalId]),
      );
      assert.ok("videos" in visible && "videos" in hidden);
      assert.ok(
        visible.videos[0].post.other_professional_reply_authors?.some(
          (author) => author.id === original.professionalId,
        ),
      );
      assert.equal(hidden.videos[0].post.other_professional_reply_authors?.length ?? 0, 0);
      assert.equal(hidden.videos[0].professionalId, respondent.professionalId);
      assert.equal(hidden.videos[0].exposureId, members[1].exposureId);
      assert.equal(hidden.revision, visible.revision);
    });
    await t.test("real authenticated HTTP resume returns the selected public posts", async () => {
      const response = await fetch(`${origin}/feed`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authorization: `Bearer ${token}`,
          "x-device": deviceId,
        },
        body: JSON.stringify({
          action: "resume",
          stateId: state.id,
          visitor_id: visitorId,
          session_id: sessionId,
          measurement_allowed: true,
          hiddenProfessionalIds: members.map((member) => member.professionalId),
          hiddenCommunityIds: [community.id],
          context: { surface: "home" },
        }),
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), JSON.parse(JSON.stringify(await presented())));
    });
    if (process.env.FRONTEND_FEED_FLOW_TEST === "true") {
      await t.test(
        "frontend client consumes the real authenticated PostgreSQL/HTTP delivery",
        async () => {
          await checkFrontendFeedFlow({
            origin,
            token,
            deviceId,
            visitorId,
            sessionId,
            stateId: state.id,
          });
        },
      );
    }
    await t.test(
      "removed or processing videos are omitted without issuing replacement exposures",
      async () => {
        const before = await db.distribution_video_exposure.count({
          where: { activation_id: activationId },
        });
        for (const data of [{ status: "processing" as const }, { deleted: true }]) {
          await db.video_asset.update({ where: { id: assetId }, data });
          try {
            assert.deepEqual(
              (await presented()).videos.map((video) => video.postId),
              [originalId],
            );
          } finally {
            await db.video_asset.update({
              where: { id: assetId },
              data: { deleted: false, status: "ready" },
            });
          }
        }
        assert.equal(
          await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
          before,
        );
        assert.deepEqual(await states.read(viewer, context, state.id), state);
      },
    );
    await t.test(
      "removed ancestors and substituted reply media cannot be exposed from a stale snapshot",
      async () => {
        await db.post_reply.update({ where: { id: parentId }, data: { deleted: true } });
        try {
          assert.equal((await presented()).videos.length, 1);
        } finally {
          await db.post_reply.update({ where: { id: parentId }, data: { deleted: false } });
        }
        await db.post_reply.update({
          where: { id: replyId },
          data: { media_url: original.candidate.mediaUrl },
        });
        try {
          assert.equal((await presented()).videos.length, 1);
        } finally {
          await db.post_reply.update({
            where: { id: replyId },
            data: { media_url: videoAssetPlaybackReference(assetId) },
          });
        }
      },
    );
    await t.test(
      "unavailable original asset and inactive community produce no stale public media",
      async () => {
        const originalAssetId = videoAssetIdFromReference(original.candidate.mediaUrl)!;
        await db.video_asset.update({
          where: { id: originalAssetId },
          data: { status: "processing" },
        });
        try {
          assert.deepEqual(
            (await presented()).videos.map((video) => video.postId),
            [postId],
          );
        } finally {
          await db.video_asset.update({
            where: { id: originalAssetId },
            data: { status: "ready" },
          });
        }
        await db.community.update({ where: { id: community.id }, data: { active: false } });
        try {
          assert.deepEqual(await presented(), {
            status: "exhausted",
            stateId: state.id,
            revision: 0,
            videos: [],
          });
        } finally {
          await db.community.update({ where: { id: community.id }, data: { active: true } });
        }
      },
    );
  } finally {
    flags.forEach((flag, index) => {
      if (oldFlags[index] === undefined) delete process.env[flag];
      else process.env[flag] = oldFlags[index];
    });
    server.close();
    await once(server, "close");
    await db.distribution_feed_state.deleteMany({
      where: { activation_id: activationId, visitor_key: `u:${userId}` },
    });
    await db.distribution_video_exposure.deleteMany({
      where: { activation_id: activationId, visitor_key: `u:${userId}` },
    });
    await db.community_post.deleteMany({ where: { id: { in: [postId, originalId] } } });
    await db.video_asset.deleteMany({ where: { id: assetId } });
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
    await db.user.deleteMany({ where: { id: userId } });
  }
}
