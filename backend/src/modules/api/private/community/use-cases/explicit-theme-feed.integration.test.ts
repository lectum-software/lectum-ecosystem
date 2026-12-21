import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

test("explicit theme feed uses real account choices without measurement or following", {
  skip: process.env.THEME_PREFERENCES_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const { default: optionalAuth } = await import("@/modules/api/middlewares/optional-auth");
  const { getJwtSecret, JWT_ALGORITHM } = await import(
    "@/modules/api/middlewares/_auth/utils/jwt-secret"
  );
  const { saveThemePreferences } = await import("../../account/content-preferences/repository");
  const { createExplicitThemeFeedHandler } = await import("./explicit-theme-feed");
  const { explicitThemeFeedValidator } = await import("../validator/feed-delivery");
  const { videoAssetPlaybackReference } = await import("@/infra/video-stream/reference");
  const professionalId = randomUUID();
  const patientId = randomUUID();
  const planId = randomUUID();
  const communityIds = [randomUUID(), randomUUID()];
  const postIds: string[] = [];
  const app = express();
  app.use(express.json(), optionalAuth);
  app.post("/feed", explicitThemeFeedValidator, createExplicitThemeFeedHandler());
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (ids: string[], query = "", headers = {}) =>
    fetch(`${base}/feed?limit=50&period=all&sort=featured${query}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ themeCommunityIds: ids }),
      signal: AbortSignal.timeout(15000),
    });
  const read = async (response: Response) => {
    assert.equal(response.status, 200);
    const body = (await response.json()) as {
      data: { data: { id: string; distribution_exposure_id?: string }[] };
    };
    assert.ok(body.data.data.every((post) => !post.distribution_exposure_id));
    return body.data.data.map((post) => post.id);
  };
  try {
    await db.subscription_plan.create({ data: { id: planId, slug: planId, name: "QA themes" } });
    await db.user.create({
      data: {
        id: patientId,
        name: "QA themes",
        role: "paciente",
        email: `${patientId}@example.invalid`,
      },
    });
    await db.user.create({
      data: {
        id: professionalId,
        name: "QA themes",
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
    });
    for (const communityId of communityIds) {
      await db.community.create({
        data: { id: communityId, slug: communityId, name: "QA themes" },
      });
      const asset = await db.video_asset.create({
        data: {
          owner_id: professionalId,
          purpose: "community_post",
          context_id: communityId,
          status: "ready",
          provider_uid: randomUUID(),
          mime_type: "video/mp4",
          size_bytes: 100,
          upload_expires_at: new Date(),
        },
      });
      const post = await db.community_post.create({
        data: {
          author_id: professionalId,
          community_id: communityId,
          title: "QA themes",
          content: "QA themes",
          media_type: "video",
          media_url: videoAssetPlaybackReference(asset.id),
        },
      });
      postIds.push(post.id);
    }
    assert.equal((await read(await request([communityIds[0]])))[0], postIds[0]);
    assert.equal((await read(await request([communityIds[1]])))[0], postIds[1]);
    await saveThemePreferences(patientId, { action: "select", communityIds: [communityIds[0]] });
    const device = randomUUID();
    const token = jwt.sign(
      { id: patientId, email: `${patientId}@example.invalid`, type: "user", device_id: device },
      getJwtSecret(),
      { algorithm: JWT_ALGORITHM, expiresIn: "5m" },
    );
    await db.user_token.create({ data: { user_id: patientId, device_id: device, token } });
    const headers = { Authorization: `Bearer ${token}`, "x-device": device };
    assert.equal((await read(await request([communityIds[1]], "", headers)))[0], postIds[0]);
    assert.deepEqual(
      await read(await request([communityIds[1]], `&community=${communityIds[0]}`)),
      [postIds[0]],
    );
    assert.equal((await request([communityIds[0]], "&themeCommunityIds=not-allowed")).status, 400);
    assert.equal((await request(Array.from({ length: 501 }, () => communityIds[0]))).status, 400);
    assert.equal(await db.community_member.count({ where: { user_id: patientId } }), 0);
    assert.equal(
      await db.distribution_video_exposure.count({ where: { professional_id: professionalId } }),
      0,
    );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.community.deleteMany({ where: { id: { in: communityIds } } });
    await db.user.deleteMany({ where: { id: { in: [patientId, professionalId] } } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
