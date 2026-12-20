import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import type { PrismaClient } from "@/external/generated/prisma/client";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import type { CommunityPostDTO } from "@/modules/api/private/community/DTOs/ICommunityDTO";
import { feed, posts } from "@/modules/api/private/community/use-cases/controller";
import { createFeedDeliveryHandler } from "@/modules/api/private/community/use-cases/feed-delivery";
import { feedValidator, postsValidator } from "@/modules/api/private/community/validator";
import {
  communityDeliveryValidator,
  feedDeliveryValidator,
} from "@/modules/api/private/community/validator/feed-delivery";
import { distributionExposureRoutes } from "@/modules/api/public/analytics/distribution-exposure";
import { guardMeasurementIdentity } from "@/modules/marketing/internal-measurement";
import { DistributionFeedExposureDelivery } from "./feed-exposure-delivery";

export async function verifyFeedDelivery(
  db: PrismaClient,
  activationId: string,
  slug: string,
  originalId: string,
  patientPostId: string,
) {
  const keys = ["VIDEO_DISTRIBUTION_EXPOSURES_ENABLED", "VIDEO_DISTRIBUTION_RESULTS_ENABLED"];
  const previous = keys.map((key) => process.env[key]);
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const identity = { visitor_id: visitorId, session_id: sessionId, measurement_allowed: true };
  const app = express();
  app.use(express.json(), optionalAuth);
  app.get("/feed", feedValidator, feed);
  app.get("/:slug/posts", postsValidator, posts);
  app.post(
    "/feed",
    guardMeasurementIdentity,
    feedDeliveryValidator,
    createFeedDeliveryHandler("feed", db, activationId),
  );
  app.post(
    "/:slug/posts",
    guardMeasurementIdentity,
    communityDeliveryValidator,
    createFeedDeliveryHandler("community", db, activationId),
  );
  app.use("/exposure", distributionExposureRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, body: unknown = identity, headers = {}) =>
    fetch(`${base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  const readPage = async (response: Response): Promise<CommunityPostDTO[]> => {
    assert.equal(response.status, 200);
    const body = (await response.json()) as {
      success: boolean;
      data: { data: CommunityPostDTO[] };
    };
    assert.equal(body.success, true);
    assert.ok(Array.isArray(body.data.data));
    return body.data.data;
  };
  const issuedIds = (page: CommunityPostDTO[]) =>
    page.flatMap((post) =>
      [
        post.distribution_exposure_id,
        post.highlighted_professional_reply?.distribution_exposure_id,
      ].filter(Boolean),
    );
  try {
    for (const key of keys) process.env[key] = "true";
    const path = `/feed?community=${slug}&limit=50&period=all`;
    assert.equal(issuedIds(await readPage(await request(path))).length, 0);
    await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });
    for (const route of [path, `/${slug}/posts?limit=50&period=all`]) {
      const plain = await readPage(await fetch(`${base}${route}`));
      assert.equal(issuedIds(plain).length, 0);
      const response = await request(route);
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      const measured = await readPage(response);
      assert.deepEqual(
        measured.map((post) => post.id),
        plain.map((post) => post.id),
      );
      const original = measured.find((post) => post.id === originalId);
      assert.ok(
        original,
        `original in delivered page: ${measured.map((post) => post.id).join(",")}`,
      );
      const reply = measured.find(
        (post) => post.id === patientPostId,
      )?.highlighted_professional_reply;
      assert.ok(original?.distribution_exposure_id, "original receives an issued ID");
      assert.ok(reply?.distribution_exposure_id, "highlighted response receives its own ID");
      assert.notEqual(original.distribution_exposure_id, reply.distribution_exposure_id);
      const row = await db.distribution_video_exposure.findUniqueOrThrow({
        where: { id: original.distribution_exposure_id },
      });
      assert.equal(row.effective_ms, 0, "delivery alone is not a qualified exposure");
      assert.equal(
        issuedIds(await readPage(await request(route, { ...identity, measurement_allowed: false })))
          .length,
        0,
      );
      assert.equal(
        issuedIds(await readPage(await request(route, identity, { Authorization: "invalid" })))
          .length,
        0,
      );
      assert.equal((await request(route, { ...identity, postId: originalId })).status, 400);
      const changed = {
        ...original,
        distribution_exposure_id: undefined,
        media_url: "/changed-video.mp4",
      };
      const decorated = await new DistributionFeedExposureDelivery(db, activationId).decorate(
        [changed],
        { userId: null, visitorKey: visitorId, measurementAllowed: true },
        "home",
      );
      assert.equal(
        decorated[0].distribution_exposure_id,
        undefined,
        "stale rendered media cannot measure a replacement",
      );
    }
    const measured = await readPage(await request(path));
    const exposureId = measured.find((post) => post.id === originalId)!.distribution_exposure_id;
    await new Promise((resolve) => setTimeout(resolve, 5100));
    const heartbeat = {
      ...identity,
      exposureId,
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
    assert.deepEqual(await (await request("/exposure", heartbeat)).json(), {
      accepted: true,
      retentionSupported: true,
    });
    assert.deepEqual(await (await request("/exposure", heartbeat)).json(), {
      accepted: true,
      retentionSupported: true,
    });
    const replyExposureId = measured.find((post) => post.id === patientPostId)
      ?.highlighted_professional_reply?.distribution_exposure_id;
    assert.ok(replyExposureId);
    const retentionHeartbeat = {
      ...heartbeat,
      exposureId: replyExposureId,
      intervals: heartbeat.intervals.map((interval) => ({
        ...interval,
        mediaStartMs: 0,
        mediaEndMs: 5000,
        playbackRate: 1,
      })),
    };
    assert.deepEqual(await (await request("/exposure", retentionHeartbeat)).json(), {
      accepted: true,
      retentionSupported: true,
    });
    assert.deepEqual(await (await request("/exposure", retentionHeartbeat)).json(), {
      accepted: true,
      retentionSupported: true,
    });
    const retentionRow = await db.distribution_video_exposure.findUniqueOrThrow({
      where: { id: replyExposureId },
    });
    assert.equal(retentionRow.unique_watched_ms, 5000);
    assert.equal(retentionRow.retention_tier, 50);
    assert.equal(
      (await request("/exposure", { ...retentionHeartbeat, durationMs: 1 })).status,
      400,
    );
    assert.equal(
      (
        await request("/exposure", {
          ...retentionHeartbeat,
          intervals: [{ ...retentionHeartbeat.intervals[0], mediaEndMs: 10001 }],
        })
      ).status,
      400,
    );
    assert.equal(
      (await db.distribution_video_exposure.findUniqueOrThrow({ where: { id: exposureId } }))
        .effective_ms,
      5000,
    );
    process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED = "false";
    assert.equal(issuedIds(await readPage(await request(path))).length, 0);
  } finally {
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
  }
}
