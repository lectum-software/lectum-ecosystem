import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { videoMeasurementRoutes } from "@/modules/api/public/analytics/distribution-exposure/measurement";
import { DistributionExposureTracking } from "@/modules/video-distribution/exposure-tracking-service";
import { DistributionPresentationCandidates } from "@/modules/video-distribution/presentation-candidates-repository";
import { recordMeasurementDelivery, settleMeasurementDeliveries } from "./delivery";
import type { MeasurementSnapshot } from "./policy";
import { measurementReport } from "./report";
import { VideoMeasurementRepository } from "./repository";

test("real PostgreSQL and HTTP: gated ledger, ownership, monotonic retries, private projection and attribution", {
  skip: process.env.MUSE_DB_TEST !== "true",
  timeout: 60000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("@/modules/muse-capture/database");
  const envBefore = { ...process.env };
  const pro = randomUUID(),
    plan = randomUUID(),
    activation = randomUUID();
  const visitor = randomUUID(),
    session = randomUUID(),
    receipt = randomUUID();
  const issued = new Date(Date.now() - 60000);
  const app = express();
  app.use(express.json({ limit: "256kb" }));
  app.use(videoMeasurementRoutes(db, activation));
  const { default: museRoutes } = await import("@/modules/api/private/ai-read/v1");
  app.use("/muse", museRoutes);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", r));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = async (snapshot: unknown, overrides = {}) => {
    const response = await fetch(`http://127.0.0.1:${address.port}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitor_id: visitor,
        session_id: session,
        measurement_allowed: true,
        snapshot,
        ...overrides,
      }),
    });
    return {
      status: response.status,
      body: (response.status === 204 ? {} : await response.json()) as { accepted?: boolean },
    };
  };
  try {
    process.env.MUSE_VIDEO_MEASUREMENT_ENABLED = "false";
    assert.equal((await request({})).status, 204);
    Object.assign(process.env, {
      MUSE_VIDEO_MEASUREMENT_ENABLED: "true",
      MUSE_VIDEO_MEASUREMENT_KEY: "a".repeat(64), // Deliberately fixed synthetic key, never a deploy credential.
      VIDEO_DISTRIBUTION_EXPOSURES_ENABLED: "true",
      VIDEO_DISTRIBUTION_RESULTS_ENABLED: "true",
    });
    await db.subscription_plan.create({ data: { id: plan, slug: plan, name: "Test plan" } });
    const user = await db.user.create({
      data: {
        id: pro,
        name: "PRIVATE_NAME",
        email: `${pro}@example.invalid`,
        role: "psicologo",
        psychologist_profile: {
          create: {
            published: true,
            crp_status: "aprovado",
            subscriptions: { create: { plan_id: plan, status: "ativa" } },
          },
        },
      },
      include: { psychologist_profile: true },
    });
    await db.distribution_activation.create({
      data: { id: activation, activated_at: new Date(issued.getTime() - 1000) },
    });
    await db.visitor_session.create({ data: { visitor_id: visitor, session_id: session } });
    const profile = user.psychologist_profile!;
    const asset = await db.video_asset.create({
      data: {
        owner_id: pro,
        context_id: profile.id,
        purpose: "profile_presentation",
        status: "ready",
        provider_uid: randomUUID(),
        mime_type: "video/mp4",
        size_bytes: 100,
        upload_expires_at: new Date(),
        duration_seconds: 10,
      },
    });
    await db.psychologist_profile.update({
      where: { id: profile.id },
      data: { video_url: videoAssetPlaybackReference(asset.id) },
    });
    const candidate = await new DistributionPresentationCandidates(db).lookup(pro);
    assert.ok(candidate);
    const tracking = new DistributionExposureTracking(db, activation);
    const viewer = { userId: null, visitorKey: visitor, measurementAllowed: true };
    assert.ok(
      await tracking.issue(viewer, {
        ...candidate,
        id: receipt,
        issuedAt: issued,
        surface: "directory",
      }),
    );
    await settleMeasurementDeliveries();
    const ledger = await db.muse_video_delivery.findUniqueOrThrow({
      where: { exposure_id: receipt },
    });
    assert.equal(ledger.video_asset_id, asset.id);
    recordMeasurementDelivery(db, {
      exposureId: receipt,
      videoAssetId: asset.id,
      communitySlug: null,
      surface: "directory",
      reason: "catalog_delivery",
    });
    await settleMeasurementDeliveries();
    assert.equal(await db.muse_video_delivery.count({ where: { exposure_id: receipt } }), 1);
    const snap: MeasurementSnapshot = {
      observation_id: randomUUID(),
      exposure_id: receipt,
      revision: 1,
      elapsed_ms: 5000,
      visible_ms: 5000,
      longest_visible_ms: 5000,
      intervals: [
        {
          startMs: 0,
          endMs: 5000,
          mediaStartMs: 0,
          mediaEndMs: 5000,
          playbackRate: 1,
          visibleFraction: 0.8,
          playing: true,
          buffering: false,
          documentVisible: true,
        },
      ],
      events: [],
      closure: null,
      partial: false,
    };
    assert.equal((await request({ ...snap, patient_name: "PRIVATE_PATIENT" })).status, 400);
    assert.equal((await request(snap, { measurement_allowed: false })).body.accepted, false);
    await db.visitor_session.create({
      data: { visitor_id: "other-visitor-test", session_id: "other-session-test" },
    });
    assert.equal(
      (await request(snap, { visitor_id: "other-visitor-test", session_id: "other-session-test" }))
        .body.accepted,
      false,
    );
    assert.equal((await request(snap)).body.accepted, true);
    assert.equal((await request(snap)).body.accepted, true);
    assert.equal((await request({ ...snap, elapsed_ms: 6000 })).status, 409);
    const closing = { ...snap, revision: 2, closure: "scroll_pass" };
    assert.equal((await request(closing)).body.accepted, true);
    assert.equal((await request(snap)).body.accepted, true); // Out-of-order retry is a no-op.
    assert.equal((await request({ ...closing, revision: 3 })).status, 409);
    assert.equal(
      (await request({ ...snap, observation_id: randomUUID(), elapsed_ms: 200000 })).status,
      400,
    );
    const repeat = {
      ...snap,
      observation_id: randomUUID(),
      revision: 1,
      closure: "scroll_pass" as const,
    };
    assert.equal((await request(repeat)).body.accepted, true);
    assert.equal(await db.muse_video_measurement.count({ where: { exposure_id: receipt } }), 2);
    const rows = await db.muse_video_measurement.findMany({ where: { exposure_id: receipt } });
    const serialized = JSON.stringify(rows);
    for (const secret of [visitor, session, "PRIVATE_NAME", "PRIVATE_PATIENT", "@example.invalid"])
      assert.equal(serialized.includes(secret), false);
    assert.equal(rows[0].session_ref, rows[1].session_ref);
    await db.distribution_profile_entry.create({
      data: { id: randomUUID(), exposure_id: receipt },
    });
    await db.distribution_video_action.create({
      data: {
        exposure_id: receipt,
        action: "save",
        source_key: randomUUID(),
        occurred_at: new Date(),
      },
    });
    await db.contact_request.create({
      data: { psychologist_id: pro, distribution_exposure_id: receipt, channel: "whatsapp" },
    });
    await db.contact_request.create({ data: { psychologist_id: pro, channel: "whatsapp" } }); // Unlinked legacy contact excluded.
    const report = await measurementReport(
      db,
      new Date(Date.now() - 3600000),
      new Date(Date.now() + 1000),
    );
    const p = report.by_professional.find((p) => p.id === pro)!;
    assert.equal(p.delivered, 1);
    assert.equal(p.observations, 2);
    assert.equal(p.effective_ms, 10000);
    assert.equal(p.attributed_results.whatsapp, 1);
    assert.equal(p.attributed_results.save, 1);
    assert.equal(p.attributed_results.profile, 1);
    assert.equal(JSON.stringify(report).includes("PRIVATE"), false);
    const sample = "feed-read-test-only-no-real-credential";
    process.env.MUSE_READ_ENABLED = "true";
    process.env.MUSE_FEED_KEY_ID = pro;
    process.env.MUSE_FEED_TOKEN_HASH = createHash("sha256").update(sample).digest("hex");
    const { localTimestamp } = await import("@/modules/api/private/ai-read/v1/use-cases/analytics");
    const today = localTimestamp(new Date()).slice(0, 10);
    const tomorrow = new Date(Date.parse(`${today}T12:00:00Z`) + 86400000)
      .toISOString()
      .slice(0, 10);
    for (const route of ["videos", "psychologists"]) {
      const response = await fetch(
        `http://127.0.0.1:${address.port}/muse/feed/${route}?from=${today}&to=${tomorrow}&surface=directory`,
        {
          headers: { Authorization: `Bearer ${sample}` },
        },
      );
      assert.equal(response.status, 200);
      const body = (await response.json()) as {
        data: {
          period_complete: boolean;
          items: Array<{ id: string; metrics: Record<string, { value: number }> }>;
        };
      };
      assert.equal(body.data.period_complete, false);
      const item = body.data.items.find((i) => i.id === (route === "videos" ? asset.id : pro))!;
      assert.ok(item);
      assert.equal(item.metrics.deliveries.value, 1);
      assert.equal(item.metrics.effective_time_ms.value, 10000);
      const text = JSON.stringify(body);
      for (const secret of [
        visitor,
        session,
        "PRIVATE_NAME",
        "PRIVATE_PATIENT",
        "@example.invalid",
        receipt,
      ])
        assert.equal(text.includes(secret), false);
    }
    const cross = await fetch(`http://127.0.0.1:${address.port}/muse/content/videos`, {
      headers: { Authorization: `Bearer ${sample}` },
    });
    assert.equal(cross.status, 403);
    await db.$executeRaw`DELETE FROM ai_read_access WHERE credential_id=${`feed:${pro}`}`;
    await db.muse_video_delivery.update({
      where: { exposure_id: receipt },
      data: { expires_at: new Date(0) },
    });
    assert.equal(
      await new VideoMeasurementRepository(db).record(
        { ...snap, observation_id: randomUUID() },
        session,
      ),
      "expired",
    );
    process.env.MUSE_VIDEO_MEASUREMENT_ENABLED = "false";
    const before = await db.muse_video_measurement.count({ where: { exposure_id: receipt } });
    assert.equal((await request(snap)).status, 204);
    assert.equal(
      await db.muse_video_measurement.count({ where: { exposure_id: receipt } }),
      before,
    );
  } finally {
    await settleMeasurementDeliveries();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    await db.user.deleteMany({ where: { id: pro } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.subscription_plan.deleteMany({ where: { id: plan } });
    await db.visitor_session.deleteMany({
      where: {
        OR: [
          { visitor_id: visitor },
          { visitor_id: "other-visitor-test", session_id: "other-session-test" },
        ],
      },
    });
    for (const k of Object.keys(process.env)) if (!(k in envBefore)) delete process.env[k];
    Object.assign(process.env, envBefore);
    await db.$disconnect();
  }
});
