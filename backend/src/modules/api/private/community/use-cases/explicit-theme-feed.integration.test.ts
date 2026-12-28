import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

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
  const { default: hiddenThemeRoutes } = await import(
    "../../account/content-preferences/hidden-themes-routes"
  );
  const { HIDDEN_THEME_TYPE, HiddenThemesRepository } = await import(
    "../../account/content-preferences/hidden-themes"
  );
  const { createExplicitThemeFeedHandler } = await import("./explicit-theme-feed");
  const { createExplicitCommunityPostsHandler } = await import("./explicit-community-posts");
  const { explicitCommunityPostsValidator } = await import("../validator/feed-delivery");
  const { HiddenProfessionalsRepository } = await import(
    "../../account/content-preferences/hidden-professionals"
  );
  const { explicitThemeFeedValidator } = await import("../validator/feed-delivery");
  const { videoAssetPlaybackReference } = await import("@/infra/video-stream/reference");
  const professionalId = randomUUID();
  const alternativeProfessionalId = randomUUID();
  const patientId = randomUUID();
  const planId = randomUUID();
  const communityIds = [randomUUID(), randomUUID()];
  const postIds: string[] = [];
  const app = express();
  app.use(express.json(), optionalAuth);
  app.use("/hidden", hiddenThemeRoutes);
  app.post("/feed", explicitThemeFeedValidator, createExplicitThemeFeedHandler());
  app.post(
    "/:slug/posts/preferences",
    explicitCommunityPostsValidator,
    createExplicitCommunityPostsHandler(),
  );
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (ids: string[], query = "", headers = {}, exclusions = {}) =>
    fetch(`${base}/feed?limit=50&period=all&sort=featured${query}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ themeCommunityIds: ids, ...exclusions }),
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
  const pageSchema = z.object({
    data: z.object({
      community: z.object({ id: z.string() }),
      count: z.number(),
      pages: z.number(),
      data: z.array(
        z.object({
          id: z.string(),
          highlighted_professional_reply: z
            .object({ author: z.object({ id: z.string() }) })
            .nullable(),
          other_professional_reply_authors: z.array(z.object({ id: z.string() })),
        }),
      ),
    }),
  });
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
    const hide = (body: unknown, authenticated = true) =>
      fetch(`${base}/hidden`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...(authenticated ? headers : {}) },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
    const choice = { communityId: communityIds[0], hidden: true };
    assert.equal((await hide(choice, false)).status, 401);
    assert.equal((await hide({ ...choice, userId: professionalId })).status, 400);
    const simultaneous = await Promise.all([hide(choice), hide(choice), hide(choice)]);
    assert.deepEqual(
      simultaneous.map((response) => response.status),
      [200, 200, 200],
    );
    assert.equal(
      await db.user_background.count({
        where: { user_id: patientId, type: HIDDEN_THEME_TYPE, deleted: false },
      }),
      1,
    );
    assert.deepEqual([...(await new HiddenThemesRepository(db).list(professionalId))], []);
    assert.ok(!(await read(await request([communityIds[0]], "", headers))).includes(postIds[0]));
    assert.equal((await read(await request([communityIds[0]])))[0], postIds[0]);
    assert.deepEqual(await read(await request([], `&community=${communityIds[0]}`, headers)), [
      postIds[0],
    ]);
    const hiddenResponse = await fetch(`${base}/hidden`, { headers });
    assert.equal(hiddenResponse.headers.get("cache-control"), "private, no-store");
    const hiddenBody = z
      .object({ data: z.object({ communityIds: z.array(z.string()) }) })
      .parse(await hiddenResponse.json());
    assert.deepEqual(hiddenBody.data, { communityIds: [communityIds[0]] });
    await db.community.update({ where: { id: communityIds[0] }, data: { active: false } });
    assert.equal((await hide({ ...choice, hidden: false })).status, 200);
    assert.deepEqual([...(await new HiddenThemesRepository(db).list(patientId))], []);
    assert.equal((await hide(choice)).status, 409);
    await db.community.update({ where: { id: communityIds[0] }, data: { active: true } });
    assert.equal((await read(await request([], "", headers)))[0], postIds[0]);
    assert.deepEqual(
      await read(await request([communityIds[1]], `&community=${communityIds[0]}`)),
      [postIds[0]],
    );
    assert.equal((await request([communityIds[0]], "&themeCommunityIds=not-allowed")).status, 400);
    assert.equal((await request(Array.from({ length: 501 }, () => communityIds[0]))).status, 400);
    const hiddenProfessionals = new HiddenProfessionalsRepository(db);
    assert.equal(await hiddenProfessionals.set(patientId, { professionalId, hidden: true }), true);
    assert.ok((await read(await request([], "", headers))).every((id) => !postIds.includes(id)));
    assert.deepEqual(await read(await request([], `&community=${communityIds[0]}`, headers)), []);
    assert.equal((await read(await request([communityIds[0]])))[0], postIds[0]);
    assert.deepEqual([...(await hiddenProfessionals.list(professionalId))], []);
    assert.equal(await hiddenProfessionals.set(patientId, { professionalId, hidden: false }), true);
    assert.equal((await read(await request([], "", headers)))[0], postIds[0]);
    assert.equal(await db.community_member.count({ where: { user_id: patientId } }), 0);
    const hiddenTheme = { hiddenCommunityIds: [communityIds[0]] };
    assert.ok(!(await read(await request([], "", {}, hiddenTheme))).includes(postIds[0]));
    assert.deepEqual(
      await read(await request([], `&community=${communityIds[0]}`, {}, hiddenTheme)),
      [postIds[0]],
    );
    const hiddenProfessional = { hiddenProfessionalIds: [professionalId] };
    const communityPosts = (body = {}, authHeaders = {}, query = "") =>
      fetch(`${base}/${communityIds[0]}/posts/preferences?sort=featured&limit=1${query}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
    const excludedResponse = await communityPosts(hiddenProfessional);
    assert.equal(excludedResponse.headers.get("cache-control"), "private, no-store");
    assert.equal(excludedResponse.status, 200);
    const excludedPage = pageSchema.parse(await excludedResponse.json());
    assert.equal(excludedPage.data.community.id, communityIds[0]);
    assert.equal(excludedPage.data.count, 0);
    assert.equal(excludedPage.data.pages, 0);
    assert.deepEqual(excludedPage.data.data, []);
    assert.deepEqual(await read(await communityPosts()), [postIds[0]]);
    assert.deepEqual(await read(await communityPosts(hiddenProfessional, headers)), [postIds[0]]);
    assert.deepEqual(await read(await communityPosts(hiddenProfessional, {}, "&search=QA")), [
      postIds[0],
    ]);
    assert.equal(
      (await communityPosts({ hiddenProfessionalIds: Array(501).fill(professionalId) })).status,
      400,
    );
    assert.equal((await communityPosts({ hiddenProfessionalIds: [5] })).status, 400);
    await hiddenProfessionals.set(patientId, { professionalId, hidden: true });
    assert.deepEqual(await read(await communityPosts({}, headers)), []);
    assert.deepEqual(await read(await communityPosts()), [postIds[0]]);
    await hiddenProfessionals.set(patientId, { professionalId, hidden: false });
    assert.deepEqual(await read(await communityPosts({}, headers)), [postIds[0]]);
    assert.ok(
      (await read(await request([], "", {}, hiddenProfessional))).every(
        (id) => !postIds.includes(id),
      ),
    );
    assert.deepEqual(
      await read(await request([], `&community=${communityIds[0]}`, {}, hiddenProfessional)),
      [],
    );
    assert.equal(
      (await read(await request([], "", headers, { ...hiddenTheme, ...hiddenProfessional })))[0],
      postIds[0],
    );
    assert.equal((await read(await request([communityIds[0]])))[0], postIds[0]);
    assert.equal((await request([], "", {}, { hiddenProfessionalIds: [5] })).status, 400);
    assert.equal(
      (await request([], "", {}, { hiddenCommunityIds: Array(501).fill("theme") })).status,
      400,
    );
    assert.equal(
      await db.distribution_video_exposure.count({ where: { professional_id: professionalId } }),
      0,
    );
    await db.user.create({
      data: {
        id: alternativeProfessionalId,
        name: "QA alternative",
        role: "psicologo",
        email: `${alternativeProfessionalId}@example.invalid`,
        psychologist_profile: {
          create: {
            published: true,
            crp_status: "aprovado",
            subscriptions: { create: { plan_id: planId, status: "ativa" } },
          },
        },
      },
    });
    const discussion = await db.community_post.create({
      data: {
        author_id: patientId,
        community_id: communityIds[0],
        title: "QA replies",
        content: "QA replies",
      },
    });
    for (const authorId of [professionalId, alternativeProfessionalId]) {
      const asset = await db.video_asset.create({
        data: {
          owner_id: authorId,
          purpose: "community_reply",
          context_id: discussion.id,
          status: "ready",
          provider_uid: randomUUID(),
          mime_type: "video/mp4",
          size_bytes: 100,
          upload_expires_at: new Date(),
        },
      });
      await db.post_reply.create({
        data: {
          author_id: authorId,
          post_id: discussion.id,
          content: "QA response",
          media_type: "video",
          media_url: videoAssetPlaybackReference(asset.id),
          upvotes_count: authorId === professionalId ? 100 : 1,
        },
      });
    }
    const replacementResponse = await communityPosts(hiddenProfessional);
    assert.equal(replacementResponse.status, 200);
    const replacement = pageSchema.parse(await replacementResponse.json()).data;
    assert.equal(replacement.count, 1);
    assert.equal(replacement.pages, 1);
    assert.equal(replacement.data[0].id, discussion.id);
    assert.equal(
      replacement.data[0].highlighted_professional_reply?.author.id,
      alternativeProfessionalId,
    );
    assert.deepEqual(replacement.data[0].other_professional_reply_authors, []);
    const restoredPage = pageSchema.parse(await (await communityPosts()).json()).data;
    assert.equal(restoredPage.count, 2);
    assert.equal(restoredPage.pages, 2);
    assert.equal(restoredPage.data[0].highlighted_professional_reply?.author.id, professionalId);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.community.deleteMany({ where: { id: { in: communityIds } } });
    await db.user.deleteMany({
      where: { id: { in: [patientId, professionalId, alternativeProfessionalId] } },
    });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
