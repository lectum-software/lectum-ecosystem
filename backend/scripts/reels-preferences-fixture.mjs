import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";

// Load source modules only after refusing every database except the disposable local one.
export async function loadReelsPreferencesRuntime() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  assert.equal(process.env.NODE_ENV, "test");
  const require = createRequire(import.meta.url);
  const express = require("express");
  const { default: db } = await import("../src/infra/database/prisma/index.ts");
  const { authenticateUserSession, requireReadyAccount } = await import(
    "../src/modules/api/middlewares/_auth/index.ts"
  );
  const { generateToken } = await import(
    "../src/modules/api/middlewares/_auth/utils/generateToken.ts"
  );
  const { default: optionalAuth } = await import(
    "../src/modules/api/middlewares/optional-auth/index.ts"
  );
  const { default: preferences } = await import(
    "../src/modules/api/private/account/content-preferences/index.ts"
  );
  const { distributionFeedFlowRoutes } = await import(
    "../src/modules/api/private/community/feed-flow.ts"
  );
  const { contentVideosValidator } = await import(
    "../src/modules/api/private/posts/validator/content-videos.ts"
  );
  const { contentVideos } = await import(
    "../src/modules/api/private/posts/use-cases/content-videos-controller.ts"
  );
  const { MARKETING_CONSENT_POLICY } = await import("../src/modules/marketing/consent-policy.ts");
  const { videoAssetPlaybackReference } = await import("../src/infra/video-stream/reference.ts");
  const { DistributionProfileEntries } = await import(
    "../src/modules/video-distribution/profile-entry-service.ts"
  );
  return {
    express,
    db,
    authenticateUserSession,
    requireReadyAccount,
    generateToken,
    optionalAuth,
    preferences,
    distributionFeedFlowRoutes,
    contentVideosValidator,
    contentVideos,
    MARKETING_CONSENT_POLICY,
    videoAssetPlaybackReference,
    DistributionProfileEntries,
  };
}

export async function createReelsPreferencesFixture() {
  const {
    express,
    db,
    authenticateUserSession,
    requireReadyAccount,
    generateToken,
    optionalAuth,
    preferences,
    distributionFeedFlowRoutes,
    contentVideosValidator,
    contentVideos,
    MARKETING_CONSENT_POLICY,
    videoAssetPlaybackReference,
    DistributionProfileEntries,
  } = await loadReelsPreferencesRuntime();
  const id = randomUUID(),
    activationId = randomUUID(),
    planId = randomUUID();
  const professionals = [randomUUID(), randomUUID()];
  const communities = [randomUUID(), randomUUID()];
  const device = randomUUID(),
    visitorId = randomUUID(),
    sessionId = randomUUID();
  const token = generateToken({ id, email: `${id}@example.invalid` }, "user", device);
  const headers = {
    "Content-Type": "application/json",
    authorization: `Bearer ${token}`,
    "x-device": device,
  };
  const app = express();
  const requests = [];
  app.use(express.json());
  app.use((req, res, next) => {
    const pathname = new URL(req.originalUrl, "http://127.0.0.1").pathname;
    res.on("finish", () =>
      requests.push({ method: req.method, path: pathname, status: res.statusCode }),
    );
    next();
  });
  app.use(
    "/api/private/account/content-preferences",
    authenticateUserSession,
    requireReadyAccount,
    preferences,
  );
  app.use(
    "/api/private/community/feed/distribution",
    optionalAuth,
    distributionFeedFlowRoutes(db, activationId),
  );
  app.get(
    "/api/private/posts/:id/content-videos",
    optionalAuth,
    contentVideosValidator,
    contentVideos,
  );
  let server;
  const close = async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
    try {
      await db.distribution_feed_state.deleteMany({ where: { activation_id: activationId } });
      await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
      await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
      await db.distribution_activation.deleteMany({ where: { id: activationId } });
      await db.community.deleteMany({ where: { id: { in: communities } } });
      await db.video_asset.deleteMany({ where: { owner_id: { in: professionals } } });
      await db.user.deleteMany({ where: { id: { in: [id, ...professionals] } } });
      await db.subscription_plan.deleteMany({ where: { id: planId } });
      await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
      assert.equal(await db.user.count({ where: { id: { in: [id, ...professionals] } } }), 0);
      assert.equal(
        await db.distribution_feed_state.count({ where: { activation_id: activationId } }),
        0,
      );
    } finally {
      await db.$disconnect();
    }
  };
  try {
    await db.subscription_plan.create({
      data: { id: planId, slug: `qa-${planId}`, name: "TASK486 isolated" },
    });
    for (const community of communities)
      await db.community.create({
        data: { id: community, slug: community, name: "TASK486 local theme" },
      });
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: new Date(Date.now() - 60000) },
    });
    await db.user.create({
      data: {
        id,
        email: `${id}@example.invalid`,
        name: "TASK486 viewer",
        role: "paciente",
        confirmed: true,
      },
    });
    await db.user_token.create({ data: { user_id: id, device_id: device, token } });
    await db.marketing_consent.create({
      data: {
        user_id: id,
        revision: 1,
        document_version: MARKETING_CONSENT_POLICY.documentVersion,
        granted_at: new Date(Date.now() - 1000),
        expires_at: new Date(Date.now() + 3600000),
      },
    });
    await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });
    const asset = async (owner_id, purpose, context_id) => {
      const row = await db.video_asset.create({
        data: {
          owner_id,
          purpose,
          context_id,
          status: "ready",
          provider_uid: randomUUID(),
          mime_type: "video/mp4",
          size_bytes: 100,
          duration_seconds: 30,
          upload_expires_at: new Date(),
        },
      });
      return videoAssetPlaybackReference(row.id);
    };
    for (const [position, professional] of professionals.entries()) {
      await db.user.create({
        data: {
          id: professional,
          email: `${professional}@example.invalid`,
          name: `TASK486 professional ${position}`,
          role: "psicologo",
          psychologist_profile: {
            create: {
              published: true,
              crp_status: "aprovado",
              subscriptions: { create: { plan_id: planId, status: "ativa" } },
            },
          },
        },
      });
      await db.distribution_initial_position.create({
        data: { professional_id: professional, activation_id: activationId, position },
      });
      const profile = await db.psychologist_profile.findUniqueOrThrow({
        where: { user_id: professional },
      });
      await db.psychologist_profile.update({
        where: { id: profile.id },
        data: { video_url: await asset(professional, "profile_presentation", profile.id) },
      });
      for (let index = 0; index < 4; index++)
        await db.community_post.create({
          data: {
            id: `${professional}-${index}`,
            author_id: professional,
            community_id: communities[position],
            title: "TASK486 local post",
            content: "Temporary isolated fixture",
            media_type: "video",
            media_url: await asset(professional, "community_post", communities[position]),
          },
        });
    }
    const postId = `${professionals[0]}-0`;
    const replyId = randomUUID();
    await db.post_reply.create({
      data: {
        id: replyId,
        post_id: postId,
        author_id: professionals[0],
        content: "TASK486 explicit reply",
        media_type: "video",
        media_url: await asset(professionals[0], "community_reply", postId),
      },
    });
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = `http://127.0.0.1:${server.address().port}`;
    const request = async (path, body, method = "POST") => {
      const response = await fetch(origin + path, {
        headers,
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(response.status, 200, `${method} ${path}`);
      return response.json();
    };
    const flow = (body) =>
      request("/api/private/community/feed/distribution?presentation=v1", {
        visitor_id: visitorId,
        session_id: sessionId,
        measurement_allowed: true,
        ...body,
      });
    const prepare = async (mode, kind = "professional") => {
      for (const professionalId of professionals)
        await request(
          "/api/private/account/content-preferences/hidden-professionals",
          { professionalId, hidden: false },
          "PUT",
        );
      for (const communityId of communities)
        await request(
          "/api/private/account/content-preferences/hidden-themes",
          { communityId, hidden: false },
          "PUT",
        );
      const context =
        mode === "direct" || mode === "community"
          ? { surface: "community", communitySlug: communities[0] }
          : { surface: "home" };
      const stateId = randomUUID();
      let batch = await flow({ action: "start", stateId, context });
      assert.equal(batch.status, "ready");
      if (mode === "presentation") {
        const entries = new DistributionProfileEntries(db, activationId);
        for (let round = 0; round < 2; round++) {
          for (const video of batch.videos)
            assert.equal(
              await entries.record(
                { userId: id, visitorKey: visitorId, measurementAllowed: true },
                { exposureId: video.exposureId, eventId: randomUUID() },
              ),
              true,
            );
          batch = await flow({ action: "advance", stateId, context, revision: batch.revision });
          assert.equal(batch.status, "ready");
        }
        assert.equal(batch.videos[0].kind, "presentation");
      }
      const catalog = (await request(`/api/private/posts/${postId}/content-videos`, null, "GET"))
        .data;
      assert.ok(catalog.data.some((item) => item.reply_id === replyId));
      return {
        mode,
        kind,
        stateId,
        batch,
        context,
        account: id,
        token,
        device,
        visitorId,
        sessionId,
        directEntry: {
          postId,
          communitySlug: communities[0],
          videoId: catalog.data[0].id,
          mediaUrl: catalog.data[0].media_url,
        },
        catalogIds: catalog.data.map((item) => item.id),
      };
    };
    const baseline = {
      consent: await db.marketing_consent.findUnique({ where: { user_id: id } }),
      positions: await db.distribution_initial_position.findMany({
        where: { activation_id: activationId },
        orderBy: { position: "asc" },
      }),
    };
    return {
      app,
      origin,
      prepare,
      requests,
      request,
      close,
      async assertUnchanged() {
        assert.deepEqual(
          await db.marketing_consent.findUnique({ where: { user_id: id } }),
          baseline.consent,
        );
        assert.deepEqual(
          await db.distribution_initial_position.findMany({
            where: { activation_id: activationId },
            orderBy: { position: "asc" },
          }),
          baseline.positions,
        );
        assert.equal(await db.contact_request.count({ where: { user_id: id } }), 0);
        assert.equal(
          await db.notification.count({ where: { user_id: { in: [id, ...professionals] } } }),
          0,
        );
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
