import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

test("visibility intervals, stale writes, reminders, cancellation and blocked auto return", {
  skip: process.env.PROFILE_UX_LOCAL_INTEGRATION !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55469");
  assert.equal(url.pathname, "/lectum_profile_ux");
  const { default: db } = await import("@/infra/database/prisma");
  const { changeVisibilityPreferences, currentVisibilityPause } = await import("./preferences");
  const { processVisibilityReturns } = await import("./worker");
  const suffix = randomUUID();
  const emailKeys = [
    "EMAIL_API_HOST",
    "EMAIL_API_PORT",
    "EMAIL_API_EMAIL",
    "EMAIL_API_KEY",
    "EMAIL_API_SENDER",
    "WEB_URL",
  ];
  const previousEmail = emailKeys.map((key) => process.env[key]);
  const catalog = { name: "Visibility QA", slug: suffix };
  const owner = await db.user.create({
    data: {
      name: "Visibility fixture",
      email: `visibility-${suffix}@example.invalid`,
      role: "psicologo",
      active: true,
      confirmed: true,
      psychologist_profile: { create: { published: true } },
    },
    include: { psychologist_profile: true },
  });
  const profileId = owner.psychologist_profile!.id;
  try {
    await db.distribution_activation.create({
      data: { id: suffix, positions: { create: { professional_id: owner.id, position: 1 } } },
    });
    const { DistributionContactResults } = await import(
      "../video-distribution/contact-results-repository"
    );
    const queue = new DistributionContactResults(db, suffix);
    assert.deepEqual((await queue.queue(new Set([owner.id])))?.professionalIds, [owner.id]);
    await db.psychologist_profile.update({ where: { id: profileId }, data: { published: false } });
    assert.deepEqual((await queue.queue(new Set([owner.id])))?.professionalIds, []);
    const { ProfileRepository } = await import(
      "@/modules/api/private/directory/psychologists/repositories/ProfileRepository"
    );
    const directory = new ProfileRepository();
    assert.equal(await directory.hasPublishedProfile(owner.id), false);
    assert.equal(await directory.hasPublishedProfile(owner.id, "different-viewer"), false);
    assert.equal(await directory.hasPublishedProfile(owner.id, owner.id), true);
    const ownRequest = { p: { id: owner.id }, auth: { id: owner.id } } as Parameters<
      typeof directory.show
    >[0];
    assert.equal((await directory.show(ownRequest))?.id, owner.id);
    assert.equal(
      await directory.show({ p: { id: owner.id } } as Parameters<typeof directory.show>[0]),
      null,
    );
    const pause = (await currentVisibilityPause(owner.id))!;
    assert.ok(pause);
    assert.equal(pause.reason, null);
    await db.psychologist_profile.update({ where: { id: profileId }, data: { published: false } });
    assert.equal((await currentVisibilityPause(owner.id))!.id, pause.id);
    const body = {
      pauseId: pause.id,
      revision: 0,
      reason: "holiday",
      note: "",
      returnDate: null,
      mode: "reminder",
    };
    assert.equal(await changeVisibilityPreferences("wrong-owner", body), 404);
    assert.equal(
      await changeVisibilityPreferences(owner.id, { ...body, returnDate: "2027-02-30" }),
      400,
    );
    assert.equal(await changeVisibilityPreferences(owner.id, body), 200);
    assert.equal(await changeVisibilityPreferences(owner.id, body), 409);
    assert.equal((await currentVisibilityPause(owner.id))!.defaultDelay, true);
    await db.profile_visibility_pause.update({
      where: { id: pause.id },
      data: { due_at: new Date(Date.now() - 1000) },
    });
    await processVisibilityReturns();
    await processVisibilityReturns();
    assert.equal(
      await db.notification.count({
        where: { user_id: owner.id, message_key: "profile_visibility_return" },
      }),
      1,
    );
    assert.equal(
      (await db.psychologist_profile.findUniqueOrThrow({ where: { id: profileId } })).published,
      false,
    );
    await db.profile_visibility_pause.update({
      where: { id: pause.id },
      data: {
        state: "pending",
        return_mode: "auto",
        due_at: new Date(Date.now() - 1000),
        revision: { increment: 1 },
      },
    });
    await processVisibilityReturns();
    assert.equal((await currentVisibilityPause(owner.id))!.state, "blocked");
    await db.psychologist_profile.update({ where: { id: profileId }, data: { published: true } });
    assert.equal(await currentVisibilityPause(owner.id), null);
    assert.ok(
      (await db.profile_visibility_pause.findUniqueOrThrow({ where: { id: pause.id } })).resumed_at,
    );
    assert.equal(await changeVisibilityPreferences(owner.id, body), 409);
    await db.psychologist_profile.update({ where: { id: profileId }, data: { published: false } });
    const next = (await currentVisibilityPause(owner.id))!;
    assert.notEqual(next.id, pause.id);
    assert.equal(await changeVisibilityPreferences(owner.id, { ...body, pauseId: next.id }), 200);
    assert.equal(
      await changeVisibilityPreferences(owner.id, { ...body, pauseId: next.id, revision: 1 }, true),
      200,
    );
    assert.equal((await currentVisibilityPause(owner.id))!.state, "cancelled");
    assert.equal((await currentVisibilityPause(owner.id))!.dueAt, null);
    await db.subscription_plan.create({ data: { id: suffix, ...catalog } });
    const specialty = await db.specialty.create({ data: { id: suffix, ...catalog } });
    const service = await db.service.create({ data: { id: suffix, ...catalog } });
    const approach = await db.approach.create({ data: { id: suffix, ...catalog } });
    await db.user.update({
      where: { id: owner.id },
      data: {
        psychologist_specialties: { create: { specialty_id: specialty.id } },
        psychologist_services: { create: { service_id: service.id } },
        psychologist_approaches: { create: { approach_id: approach.id } },
      },
    });
    const asset = await db.video_asset.create({
      data: {
        owner_id: owner.id,
        context_id: profileId,
        purpose: "profile_presentation",
        status: "ready",
        provider_uid: suffix,
        mime_type: "video/mp4",
        size_bytes: 100,
        duration_seconds: 120,
        upload_expires_at: new Date(),
      },
    });
    const { videoAssetPlaybackReference } = await import("@/infra/video-stream/reference");
    await db.psychologist_profile.update({
      where: { id: profileId },
      data: {
        crp_status: "aprovado",
        cpf: "12345678901",
        crp: "06/123456",
        birthdate: new Date("1990-01-01"),
        gender: "feminino",
        modality: "online",
        professional_address_city: "Sao Paulo",
        professional_address_state: "SP",
        target_audience: ["adultos"],
        video_url: videoAssetPlaybackReference(asset.id),
        subscriptions: { create: { plan_id: suffix, status: "ativa" } },
      },
    });
    await db.profile_visibility_pause.update({
      where: { id: next.id },
      data: { state: "pending", return_mode: "auto", due_at: new Date(Date.now() - 1000) },
    });
    await Promise.all([processVisibilityReturns(), processVisibilityReturns()]);
    assert.deepEqual((await queue.queue(new Set([owner.id])))?.professionalIds, [owner.id]);
    assert.equal(
      (await db.psychologist_profile.findUniqueOrThrow({ where: { id: profileId } })).published,
      true,
    );
    assert.equal(await currentVisibilityPause(owner.id), null);
    assert.equal(
      await db.profile_visibility_event.count({
        where: { pause_id: next.id, kind: "activated_automatically" },
      }),
      1,
    );
    assert.equal(
      await db.notification.count({
        where: { user_id: owner.id, id: { startsWith: "visibility_" } },
      }),
      3,
    );
    let sends = 0;
    const delivery = {
      configured: () => true,
      send: async () => {
        sends++;
        return true;
      },
    };
    process.env.WEB_URL = "http://localhost:3221";
    const { processVisibilityEmails } = await import("./email-worker");
    await processVisibilityEmails(delivery);
    await processVisibilityEmails(delivery);
    assert.equal(sends, 1);
    assert.equal(
      await db.notification_delivery.count({ where: { user_id: owner.id, status: "sent" } }),
      1,
    );
    assert.equal(
      await db.notification_delivery.count({ where: { user_id: owner.id, status: "skipped" } }),
      2,
    );
    await db.notification_delivery.updateMany({
      where: { user_id: owner.id, status: "sent" },
      data: { status: "sending", updatedAt: new Date(Date.now() - 600_000) },
    });
    await processVisibilityEmails(delivery);
    assert.equal(sends, 1);
    assert.equal(
      await db.profile_visibility_event.count({
        where: { pause_id: next.id, kind: "email_unconfirmed" },
      }),
      1,
    );
  } finally {
    emailKeys.forEach((key, index) => {
      if (previousEmail[index] === undefined) delete process.env[key];
      else process.env[key] = previousEmail[index];
    });
    await db.notification_delivery.deleteMany({
      where: { user_id: owner.id, trigger_key: "profile_visibility_return" },
    });
    await db.notification.deleteMany({
      where: { user_id: owner.id, message_key: "profile_visibility_return" },
    });
    await db.user.deleteMany({
      where: { id: owner.id, email: `visibility-${suffix}@example.invalid` },
    });
    await db.subscription_plan.deleteMany({ where: { id: suffix } });
    await db.distribution_activation.deleteMany({ where: { id: suffix } });
    await db.specialty.deleteMany({ where: { id: suffix } });
    await db.service.deleteMany({ where: { id: suffix } });
    await db.approach.deleteMany({ where: { id: suffix } });
    await db.$disconnect();
  }
});
