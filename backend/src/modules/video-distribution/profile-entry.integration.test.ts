import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import express from "express";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import directoryRoutes from "@/modules/api/private/directory/psychologists";
import { ContactRepository } from "@/modules/api/private/directory/psychologists/repositories/ContactRepository";
import { distributionExposureRoutes } from "@/modules/api/public/analytics/distribution-exposure";
import { PROFILE_ATTRIBUTION_WINDOW_MS } from "./attribution-policy";
import { retainVideoContactOrigin } from "./contact-attribution-service";
import { DistributionContactResults } from "./contact-results-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionProfileEntries } from "./profile-entry-service";

test("profile entries and confirmed contacts preserve trusted video attribution", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = "global-v1";
  assert.equal(await db.distribution_activation.findUnique({ where: { id: activationId } }), null);
  const professionalId = randomUUID();
  const actorId = randomUUID();
  const communityId = randomUUID();
  const planId = randomUUID();
  const visitorId = randomUUID();
  const sessionId = randomUUID();
  const slug = `qa-${communityId}`;
  const flags = ["VIDEO_DISTRIBUTION_EXPOSURES_ENABLED", "VIDEO_DISTRIBUTION_RESULTS_ENABLED"];
  const previous = flags.map((key) => process.env[key]);
  const viewer = { userId: null, visitorKey: visitorId, measurementAllowed: true };
  const base = new Date(Date.now() - 10_000);
  let clock = base;
  const tracking = new DistributionExposureTracking(
    db,
    activationId,
    async () => true,
    () => clock,
  );
  const entries = new DistributionProfileEntries(
    db,
    activationId,
    async () => true,
    () => clock,
  );
  const app = express();
  app.use(express.json());
  app.use("/exposure", distributionExposureRoutes(db, activationId));
  app.use("/psychologists", directoryRoutes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, body: unknown, headers = {}) =>
    fetch(`${host}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  try {
    for (const key of flags) process.env[key] = "true";
    await db.subscription_plan.create({ data: { id: planId, slug: `qa-${planId}`, name: "QA" } });
    await db.community.create({ data: { id: communityId, slug, name: "QA attribution" } });
    await db.user.create({
      data: { id: actorId, name: "QA", email: `${actorId}@example.invalid` },
    });
    await db.user.create({
      data: {
        id: professionalId,
        role: "psicologo",
        name: "QA",
        email: `${professionalId}@example.invalid`,
        psychologist_profile: {
          create: {
            published: true,
            crp_status: "aprovado",
            whatsapp: "+5511999999999",
            subscriptions: { create: { plan_id: planId, status: "ativa" } },
          },
        },
      },
    });
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: new Date(base.getTime() - 1000) },
    });
    const assets: string[] = [];
    const deliveries: string[] = [];
    for (let i = 0; i < 2; i++) {
      const asset = await db.video_asset.create({
        data: {
          owner_id: professionalId,
          purpose: "community_post",
          context_id: slug,
          status: "ready",
          provider_uid: randomUUID(),
          mime_type: "video/mp4",
          size_bytes: 100,
          upload_expires_at: new Date(),
        },
      });
      assets.push(asset.id);
      const post = await db.community_post.create({
        data: {
          author_id: professionalId,
          community_id: communityId,
          title: "QA",
          content: "QA",
          media_type: "video",
          media_url: videoAssetPlaybackReference(asset.id),
        },
      });
      const candidate = await new DistributionFeedCandidatesRepository(db).lookup({
        professionalId,
        postId: post.id,
        replyId: null,
        mediaId: null,
        kind: "original",
      });
      assert.ok(candidate);
      const id = randomUUID();
      assert.deepEqual(
        await tracking.issue(viewer, { ...candidate, id, issuedAt: base, surface: "home" }),
        { exposureId: id },
      );
      deliveries.push(id);
    }
    const first = { eventId: randomUUID(), exposureId: deliveries[0] };
    const second = { eventId: randomUUID(), exposureId: deliveries[1] };

    await t.test(
      "entry needs no retention threshold and concurrent replay cannot extend its date",
      async () => {
        assert.deepEqual(
          await Promise.all(Array.from({ length: 4 }, () => entries.record(viewer, first))),
          [true, true, true, true],
        );
        clock = new Date(base.getTime() + 1000);
        assert.equal(await entries.record(viewer, first), true);
        const row = await db.distribution_profile_entry.findUniqueOrThrow({
          where: { id: first.eventId },
        });
        assert.equal(row.occurred_at.getTime(), base.getTime());
        assert.equal(
          await entries.record(viewer, { ...first, exposureId: second.exposureId }),
          false,
        );
        assert.equal(
          (
            await db.distribution_video_exposure.findUniqueOrThrow({
              where: { id: first.exposureId },
            })
          ).qualified,
          false,
        );
      },
    );

    await t.test(
      "latest entry wins, direct contact keeps its video, and absent origin is never inferred",
      async () => {
        assert.equal(await entries.record(viewer, second), true);
        assert.deepEqual(
          await entries.contactOrigin(viewer, professionalId, { fromProfile: true }),
          {
            distribution_exposure_id: second.exposureId,
            distribution_profile_entry_id: second.eventId,
          },
        );
        assert.deepEqual(
          await entries.contactOrigin(viewer, professionalId, { exposureId: first.exposureId }),
          {
            distribution_exposure_id: first.exposureId,
            distribution_profile_entry_id: null,
          },
        );
        assert.equal(await entries.contactOrigin(viewer, professionalId, {}), null);
        assert.equal(
          await entries.contactOrigin(viewer, professionalId, {
            fromProfile: true,
            exposureId: first.exposureId,
          }),
          null,
        );
        assert.equal(
          await entries.contactOrigin(viewer, actorId, { exposureId: first.exposureId }),
          null,
        );
      },
    );

    await t.test("24-hour boundary is inclusive and profile reads do not renew it", async () => {
      const lastEntry = clock.getTime();
      clock = new Date(lastEntry + PROFILE_ATTRIBUTION_WINDOW_MS);
      assert.ok(await entries.contactOrigin(viewer, professionalId, { fromProfile: true }));
      clock = new Date(clock.getTime() + 1);
      assert.equal(
        await entries.contactOrigin(viewer, professionalId, { fromProfile: true }),
        null,
      );
      clock = new Date(base.getTime() + 1000);
    });

    await t.test(
      "identity, consent, unavailable media and changed context cannot acquire attribution",
      async () => {
        for (const changed of [
          { ...viewer, measurementAllowed: false },
          { ...viewer, visitorKey: randomUUID() },
          { ...viewer, userId: actorId },
          { ...viewer, userId: professionalId },
        ]) {
          assert.equal(await entries.record(changed, { ...first, eventId: randomUUID() }), false);
          assert.equal(
            await entries.contactOrigin(changed, professionalId, { fromProfile: true }),
            null,
          );
        }
        await db.video_asset.update({ where: { id: assets[1] }, data: { status: "processing" } });
        assert.equal(
          await entries.contactOrigin(viewer, professionalId, { fromProfile: true }),
          null,
        );
        await db.video_asset.update({ where: { id: assets[1] }, data: { status: "ready" } });
        await db.community.update({
          where: { id: communityId },
          data: { slug: `${slug}-changed` },
        });
        assert.equal(await entries.record(viewer, { ...first, eventId: randomUUID() }), false);
        await db.community.update({ where: { id: communityId }, data: { slug } });
      },
    );

    await t.test(
      "HTTP entry requires existing session, permission, flags and only accepts issued IDs",
      async () => {
        const body = {
          ...first,
          eventId: randomUUID(),
          visitor_id: visitorId,
          session_id: sessionId,
          measurement_allowed: true,
        };
        assert.deepEqual(await (await request("/exposure/profile-entry", body)).json(), {
          accepted: false,
        });
        await db.visitor_session.create({ data: { visitor_id: visitorId, session_id: sessionId } });
        assert.deepEqual(
          await (
            await request("/exposure/profile-entry", { ...body, measurement_allowed: false })
          ).json(),
          { accepted: false },
        );
        assert.deepEqual(
          await (
            await request("/exposure/profile-entry", body, { Authorization: "invalid" })
          ).json(),
          { accepted: false },
        );
        assert.equal(
          (
            await request("/exposure/profile-entry", {
              ...body,
              occurredAt: new Date().toISOString(),
            })
          ).status,
          400,
        );
        assert.equal(
          (await request("/exposure/profile-entry", { ...body, professionalId })).status,
          400,
        );
        assert.deepEqual(await (await request("/exposure/profile-entry", body)).json(), {
          accepted: true,
        });
        assert.deepEqual(await (await request("/exposure/profile-entry", body)).json(), {
          accepted: true,
        });
        for (const key of flags) {
          process.env[key] = "false";
          assert.equal(
            (await request("/exposure/profile-entry", { ...body, eventId: randomUUID() })).status,
            204,
          );
          process.env[key] = "true";
        }
      },
    );

    await t.test(
      "frontend transport reaches real profile and contact routes without losing an immediate click",
      async () => {
        const moduleUrl = pathToFileURL(
          resolve(
            process.cwd(),
            "../frontend/src/components/analytics/distribution-contact-transport.ts",
          ),
        ).href;
        const { createDistributionContactTransport } = await import(moduleUrl);
        const transport = createDistributionContactTransport({
          context: () => ({ scope: "local-consent", visitor_id: visitorId, session_id: sessionId }),
          uuid: randomUUID,
          timeoutMs: 10_000,
          send: (body: unknown, signal: AbortSignal) =>
            fetch(`${host}/exposure/profile-entry`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
              signal,
            }),
        });
        transport.profileEntry(professionalId, first.exposureId);
        const origin = await transport.contact(professionalId, true, { fromProfile: true });
        const response = await request(`/psychologists/${professionalId}/contact-click`, {
          ...origin,
          visitor_id: visitorId,
          measurement_allowed: true,
          contact_confirmed: true,
        });
        assert.equal(response.status, 200);
        const payload = (await response.json()) as { data: { contact_request_id: string } };
        await new DistributionContactResults(db).record(payload.data.contact_request_id);
        const row = await db.contact_request.findUniqueOrThrow({
          where: { id: payload.data.contact_request_id },
        });
        assert.equal(row.distribution_exposure_id, first.exposureId);
        assert.ok(row.distribution_profile_entry_id);
      },
    );

    await t.test(
      "actual contact API persists direct and profile provenance only after confirmation",
      async () => {
        const body = { visitor_id: visitorId, measurement_allowed: true, contact_confirmed: true };
        const click = async (extra: Record<string, unknown>) => {
          const response = await request(`/psychologists/${professionalId}/contact-click`, {
            ...body,
            ...extra,
          });
          assert.equal(response.status, 200);
          const payload = (await response.json()) as {
            success: boolean;
            data: { contact_request_id: string; whatsapp_url: string };
          };
          assert.equal(payload.success, true);
          assert.ok(payload.data.whatsapp_url);
          await new DistributionContactResults(db).record(payload.data.contact_request_id);
          return db.contact_request.findUniqueOrThrow({
            where: { id: payload.data.contact_request_id },
          });
        };
        const direct = await click({ distribution_exposure_id: first.exposureId });
        assert.equal(direct.distribution_exposure_id, first.exposureId);
        assert.equal(direct.distribution_profile_entry_id, null);
        const profile = await click({ distribution_from_profile: true });
        assert.equal(
          profile.distribution_exposure_id,
          first.exposureId,
          "latest HTTP entry supersedes earlier service entry",
        );
        assert.ok(profile.distribution_profile_entry_id);
        const legacyResponse = await request(`/psychologists/${professionalId}/contact`, {
          ...body,
          patient_phone: "+5511999999999",
          consent_accepted: true,
          distribution_exposure_id: first.exposureId,
        });
        assert.equal(legacyResponse.status, 200);
        const legacyPayload = (await legacyResponse.json()) as {
          success: boolean;
          data: { contact_request_id: string };
        };
        assert.equal(legacyPayload.success, true);
        await new DistributionContactResults(db).record(legacyPayload.data.contact_request_id);
        assert.equal(
          (
            await db.contact_request.findUniqueOrThrow({
              where: { id: legacyPayload.data.contact_request_id },
            })
          ).distribution_exposure_id,
          first.exposureId,
        );
        assert.equal((await click({})).distribution_exposure_id, null);
        assert.equal(
          (await click({ distribution_exposure_id: first.exposureId, contact_confirmed: false }))
            .distribution_exposure_id,
          null,
        );
        assert.equal(
          (await click({ distribution_exposure_id: randomUUID() })).distribution_exposure_id,
          null,
        );
        process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED = "false";
        assert.equal(
          (await click({ distribution_from_profile: true })).distribution_exposure_id,
          null,
        );
        process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED = "true";
        const denied = await new ContactRepository().registerClick({
          p: { id: professionalId },
          b: {
            ...body,
            measurement_allowed: false,
            distribution_exposure_id: first.exposureId,
          },
        });
        assert.equal(denied.ok && denied.data.tracked, false);
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          1,
        );
      },
    );

    await t.test(
      "real profile route contributes one visit per video delivery, separately from contacts",
      async () => {
        const { DistributionProfileVisitEvidence } = await import(
          "./profile-visit-evidence-repository"
        );
        const rows = await db.distribution_video_exposure.findMany({
          where: { id: { in: deliveries } },
        });
        assert.equal(rows.length, 2);
        const result = (await new DistributionProfileVisitEvidence(db, activationId).read({
          professionalId,
          contextKey: rows[0].context_key,
          videoKeys: rows.map((row) => row.video_key),
          from: base,
          until: new Date(Date.now() + 1000),
        }))!;
        for (const row of rows) {
          assert.equal(result.videos.get(row.video_key)!.profileVisits, 1);
          assert.equal(result.videos.get(row.video_key)!.qualifiedOpportunities, 0);
          assert.equal(result.videos.get(row.video_key)!.opportunities, 1);
        }
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          1,
        );
      },
    );

    await t.test(
      "deleted attribution falls back without preventing contact; account claim cannot inherit guest entries",
      async () => {
        await db.distribution_profile_entry.delete({ where: { id: second.eventId } });
        assert.equal(
          await db.$transaction((tx) =>
            retainVideoContactOrigin(tx, {
              distribution_exposure_id: second.exposureId,
              distribution_profile_entry_id: second.eventId,
            }),
          ),
          null,
        );
        await db.distribution_video_exposure.delete({ where: { id: second.exposureId } });
        assert.equal(
          await db.$transaction((tx) =>
            retainVideoContactOrigin(tx, {
              distribution_exposure_id: second.exposureId,
              distribution_profile_entry_id: null,
            }),
          ),
          null,
        );
        await db.distribution_visitor_claim.create({
          data: { visitor_key: `v:${visitorId}`, user_id: actorId },
        });
        assert.equal(await entries.record(viewer, { ...first, eventId: randomUUID() }), false);
        assert.equal(
          await entries.contactOrigin(viewer, professionalId, { fromProfile: true }),
          null,
        );
        await db.distribution_video_exposure.delete({ where: { id: first.exposureId } });
        assert.equal(
          await db.contact_request.count({
            where: {
              psychologist_id: professionalId,
              OR: [
                { distribution_exposure_id: { not: null } },
                { distribution_profile_entry_id: { not: null } },
              ],
            },
          }),
          0,
        );
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          1,
        );
      },
    );
  } finally {
    flags.forEach((key, index) => {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    });
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.visitor_session.deleteMany({ where: { visitor_id: visitorId } });
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.delete({ where: { id: activationId } });
    await db.community.delete({ where: { id: communityId } });
    await db.notification.deleteMany({ where: { user_id: { in: [professionalId, actorId] } } });
    await db.user.deleteMany({ where: { id: { in: [professionalId, actorId] } } });
    await db.subscription_plan.delete({ where: { id: planId } });
    await db.$disconnect();
  }
});
