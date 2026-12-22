import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import express from "express";
import { z } from "zod";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import {
  presentationDeliveryRequestSchema,
  presentationDeliveryRoutes,
} from "@/modules/api/private/directory/psychologists/presentation-delivery";
import { exposureContextKey } from "./exposure-context";
import { DistributionExposureTracking } from "./exposure-tracking-service";

test("presentation delivery does not accept client-issued identities or arbitrary contexts", () => {
  const body = {
    professionalId: "professional",
    surface: "directory",
    visitor_id: randomUUID(),
    session_id: randomUUID(),
    measurement_allowed: true,
  };
  assert.equal(presentationDeliveryRequestSchema.safeParse(body).success, true);
  for (const extra of [
    { exposureId: randomUUID() },
    { mediaUrl: "https://example.invalid/video" },
    { profileId: randomUUID() },
    { qualified: true },
    { surface: "home" },
  ])
    assert.equal(presentationDeliveryRequestSchema.safeParse({ ...body, ...extra }).success, false);
});

test("real presentation delivery binds current media and permission without awarding exposure", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const database = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(database.hostname, "127.0.0.1");
  assert.equal(database.port, "55461");
  assert.equal(database.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const professionalId = randomUUID(),
    profileId = randomUUID(),
    planId = randomUUID();
  const activationId = randomUUID(),
    visitorId = randomUUID(),
    sessionId = randomUUID();
  const flags = [
    "VIDEO_DISTRIBUTION_DIRECTORY_ENABLED",
    "VIDEO_DISTRIBUTION_EXPOSURES_ENABLED",
    "VIDEO_DISTRIBUTION_RESULTS_ENABLED",
  ];
  const previousFlags = flags.map((key) => process.env[key]);
  const app = express();
  app.use(express.json());
  app.use("/delivery", presentationDeliveryRoutes(db, activationId));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/delivery`;
  const body = {
    professionalId,
    surface: "directory",
    visitor_id: visitorId,
    session_id: sessionId,
    measurement_allowed: true,
  };
  const post = (overrides: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ ...body, ...overrides }),
      signal: AbortSignal.timeout(15000),
    });
  const count = () =>
    db.distribution_video_exposure.count({ where: { activation_id: activationId } });
  try {
    for (const flag of flags) process.env[flag] = "true";
    await db.subscription_plan.create({ data: { id: planId, slug: `qa-${planId}`, name: "QA" } });
    await db.user.create({
      data: {
        id: professionalId,
        name: "QA presentation",
        role: "psicologo",
        email: `${professionalId}@example.invalid`,
        psychologist_profile: {
          create: {
            id: profileId,
            published: true,
            crp_status: "aprovado",
            subscriptions: { create: { plan_id: planId, status: "ativa" } },
          },
        },
      },
    });
    const asset = await db.video_asset.create({
      data: {
        owner_id: professionalId,
        context_id: profileId,
        purpose: "profile_presentation",
        status: "ready",
        provider_uid: randomUUID(),
        mime_type: "video/mp4",
        size_bytes: 100,
        duration_seconds: 120,
        upload_expires_at: new Date(),
      },
    });
    const mediaUrl = videoAssetPlaybackReference(asset.id);
    await db.psychologist_profile.update({
      where: { id: profileId },
      data: { video_url: mediaUrl },
    });
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: new Date(Date.now() - 1000) },
    });
    await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });

    await t.test("disabled gates leave no delivery even with malformed input", async () => {
      for (const flag of flags) {
        process.env[flag] = "false";
        const response = await post({ exposureId: "invented" });
        assert.equal(response.status, 204);
        assert.equal(response.headers.get("cache-control"), "no-store");
        process.env[flag] = "true";
      }
      assert.equal(await count(), 0);
    });
    await t.test(
      "denied, missing session and failed authentication cannot become guest measurement",
      async () => {
        for (const change of [{ measurement_allowed: false }, { session_id: randomUUID() }]) {
          assert.deepEqual(await (await post(change)).json(), { status: "unavailable" });
        }
        assert.deepEqual(
          await (await post({}, { Authorization: "Bearer invalid-qa-token" })).json(),
          { status: "unavailable" },
        );
        assert.equal(await count(), 0);
        const forged = await post({ exposureId: randomUUID() });
        assert.equal(forged.status, 400);
        assert.equal(await count(), 0);
      },
    );
    let exposureId = "";
    await t.test(
      "directory and profile emit only current public identity; opening earns nothing",
      async () => {
        for (const surface of ["directory", "profile"] as const) {
          const response = await post({ surface });
          assert.equal(response.status, 200);
          assert.equal(response.headers.get("cache-control"), "no-store");
          const delivered = z
            .object({
              status: z.literal("ready"),
              exposureId: z.string().min(1),
              professionalId: z.string().min(1),
              profileId: z.string().min(1),
              mediaUrl: z.string().min(1),
            })
            .strict()
            .parse(await response.json());
          assert.deepEqual(Object.keys(delivered).sort(), [
            "exposureId",
            "mediaUrl",
            "professionalId",
            "profileId",
            "status",
          ]);
          assert.equal(delivered.status, "ready");
          assert.equal(delivered.professionalId, professionalId);
          assert.equal(delivered.profileId, profileId);
          assert.equal(delivered.mediaUrl, mediaUrl);
          assert.notEqual(delivered.exposureId, exposureId);
          exposureId = delivered.exposureId;
          const row = await db.distribution_video_exposure.findUniqueOrThrow({
            where: { id: exposureId },
          });
          assert.equal(row.visitor_key, `v:${visitorId}`);
          assert.equal(row.context_key, exposureContextKey(surface, ""));
          assert.equal(row.qualified, false);
          assert.equal(row.effective_ms, 0);
          assert.equal(row.duration_ms, 120000);
        }
        assert.equal(await count(), 2);
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          0,
        );
      },
    );
    await t.test(
      "unpublished or unavailable presentation cannot be delivered or reused",
      async () => {
        await db.psychologist_profile.update({
          where: { id: profileId },
          data: { published: false },
        });
        assert.deepEqual(await (await post()).json(), { status: "unavailable" });
        await db.psychologist_profile.update({
          where: { id: profileId },
          data: { published: true },
        });
        await db.video_asset.update({ where: { id: asset.id }, data: { status: "processing" } });
        assert.deepEqual(await (await post()).json(), { status: "unavailable" });
        assert.equal(
          await new DistributionExposureTracking(db, activationId).currentExposure(
            { userId: null, visitorKey: visitorId, measurementAllowed: true },
            exposureId,
          ),
          null,
        );
        assert.equal(await count(), 2);
      },
    );
    await t.test(
      "a visitor session belonging to an account is not an anonymous session",
      async () => {
        await db.video_asset.update({ where: { id: asset.id }, data: { status: "ready" } });
        await db.visitor_session.updateMany({
          where: { visitor_id: visitorId },
          data: { user_id: professionalId },
        });
        assert.deepEqual(await (await post()).json(), { status: "unavailable" });
        assert.equal(await count(), 2);
      },
    );
  } finally {
    flags.forEach((flag, index) => {
      if (previousFlags[index] === undefined) delete process.env[flag];
      else process.env[flag] = previousFlags[index];
    });
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
    await db.video_asset.deleteMany({ where: { owner_id: professionalId } });
    await db.user.deleteMany({ where: { id: professionalId } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
