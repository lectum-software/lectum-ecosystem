import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { presentPresentationVideo } from "@/modules/api/private/community/feed-presentation-video";
import { MARKETING_CONSENT_POLICY } from "@/modules/marketing/consent-policy";
import { exposureContextKey } from "./exposure-context";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { exposureVideoKey, exposureVideoLocator } from "./exposure-video-identity";
import { DistributionPresentationCandidates } from "./presentation-candidates-repository";
import { DistributionProfileEntries } from "./profile-entry-service";
import { DistributionVideoActions } from "./video-action-service";
import { DistributionVideoMemory } from "./video-memory-repository";

test("presentation uses real catalog, measurement and attribution without synthetic posts", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const professionalId = randomUUID();
  const userId = randomUUID();
  const planId = randomUUID();
  const activationId = randomUUID();
  const profileId = randomUUID();
  const viewer = { userId, visitorKey: randomUUID(), measurementAllowed: true };
  const catalog = new DistributionPresentationCandidates(db);
  const tracking = new DistributionExposureTracking(db, activationId);
  const entries = new DistributionProfileEntries(db, activationId);
  const actions = new DistributionVideoActions(db, activationId);
  const issuedAt = new Date(Date.now() - 30000);
  try {
    await db.subscription_plan.create({ data: { id: planId, slug: `qa-${planId}`, name: "QA" } });
    await db.user.create({
      data: {
        id: professionalId,
        name: "QA introduction",
        email: `${professionalId}@example.invalid`,
        role: "psicologo",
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
    await db.user.create({
      data: { id: userId, name: "QA viewer", email: `${userId}@example.invalid`, role: "paciente" },
    });
    await db.marketing_consent.create({
      data: {
        user_id: userId,
        document_version: MARKETING_CONSENT_POLICY.documentVersion,
        granted_at: issuedAt,
        expires_at: new Date(Date.now() + 3600000),
      },
    });
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: new Date(issuedAt.getTime() - 1000) },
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
        upload_expires_at: new Date(),
        duration_seconds: 120,
      },
    });
    await db.psychologist_profile.update({
      where: { id: profileId },
      data: { video_url: videoAssetPlaybackReference(asset.id) },
    });
    const candidate = await catalog.lookup(professionalId);
    assert.ok(candidate);
    const key = exposureVideoKey(candidate);
    const delivery = { ...candidate, id: randomUUID(), issuedAt, surface: "directory" as const };

    await t.test(
      "presentation DTO exposes only public profile data and never fabricates a post",
      async () => {
        await db.psychologist_profile.update({
          where: { id: profileId },
          data: { bio: "Public profile biography" },
        });
        const selected = {
          ...candidate,
          postId: null,
          replyId: null,
          mediaId: null,
          communitySlug: "" as const,
        };
        const dto = await presentPresentationVideo(db, selected, delivery.id, new Set(), 3);
        assert.ok(dto);
        assert.equal(dto.batchNumber, 3);
        assert.equal(dto.kind, "presentation");
        assert.equal(dto.postId, null);
        assert.equal(dto.presentation.profileId, profileId);
        assert.equal(dto.presentation.mediaUrl, candidate.mediaUrl);
        assert.equal(dto.presentation.bio, "Public profile biography");
        assert.equal(dto.presentation.author.id, professionalId);
        assert.equal(dto.presentation.author.verified, true);
        assert.deepEqual(Object.keys(dto.presentation).sort(), [
          "author",
          "bio",
          "mediaUrl",
          "profileId",
        ]);
        assert.equal("post" in dto, false);
        assert.equal("community" in dto.presentation, false);
        assert.equal("email" in dto.presentation.author, false);
        assert.equal("subscriptions" in dto.presentation.author, false);
        assert.equal(
          await presentPresentationVideo(db, selected, delivery.id, new Set([professionalId])),
          null,
        );
        assert.equal(
          await presentPresentationVideo(
            db,
            { ...selected, profileId: randomUUID() },
            delivery.id,
            new Set(),
          ),
          null,
        );
        assert.equal(
          await presentPresentationVideo(
            db,
            { ...selected, mediaUrl: "stale-media" },
            delivery.id,
            new Set(),
          ),
          null,
        );
      },
    );

    await t.test(
      "catalog has no post dependency and enforces profile, ownership and ready asset",
      async () => {
        assert.equal(await db.community_post.count({ where: { author_id: professionalId } }), 0);
        assert.equal(await db.post_reply.count({ where: { author_id: professionalId } }), 0);
        assert.equal(await catalog.lookup(professionalId, randomUUID()), null);
        assert.equal(await catalog.lookup(userId, profileId), null);
        for (const change of [
          { status: "processing" },
          { deleted: true },
          { purpose: "community_post" },
          { context_id: randomUUID() },
          { owner_id: userId },
        ]) {
          await db.video_asset.update({ where: { id: asset.id }, data: change });
          assert.equal(await catalog.lookup(professionalId), null);
          assert.equal(
            await presentPresentationVideo(
              db,
              {
                ...candidate,
                postId: null,
                replyId: null,
                mediaId: null,
                communitySlug: "",
              },
              delivery.id,
              new Set(),
            ),
            null,
          );
          await db.video_asset.update({
            where: { id: asset.id },
            data: {
              status: "ready",
              deleted: false,
              purpose: "profile_presentation",
              context_id: profileId,
              owner_id: professionalId,
            },
          });
        }
        for (const change of [
          { published: false },
          { deleted: true },
          { crp_status: "rejeitado" },
        ]) {
          await db.psychologist_profile.update({ where: { id: profileId }, data: change });
          assert.equal(await catalog.lookup(professionalId), null);
          await db.psychologist_profile.update({
            where: { id: profileId },
            data: { published: true, deleted: false, crp_status: "aprovado" },
          });
        }
        await db.professional_subscription.updateMany({
          where: { psychologist_id: profileId },
          data: { status: "inativa" },
        });
        assert.equal(await catalog.lookup(professionalId), null);
        await db.professional_subscription.updateMany({
          where: { psychologist_id: profileId },
          data: { status: "ativa" },
        });
        assert.deepEqual(await catalog.lookup(professionalId), candidate);
      },
    );

    await t.test(
      "directory and feed share media memory without creating qualified views at delivery",
      async () => {
        assert.deepEqual(exposureVideoLocator(key, professionalId), {
          professionalId,
          kind: "presentation",
          profileId,
        });
        assert.deepEqual(await tracking.issue(viewer, delivery), { exposureId: delivery.id });
        const row = await tracking.currentExposure(viewer, delivery.id);
        assert.ok(row);
        assert.equal(row.qualified, false);
        assert.equal(row.duration_ms, 120000);
        assert.equal(row.context_key, exposureContextKey("directory", ""));
        assert.equal(row.video_key, key);
        const body = {
          exposureId: delivery.id,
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
        };
        await tracking.heartbeat(viewer, body);
        await tracking.heartbeat(viewer, body);
        assert.equal((await tracking.currentExposure(viewer, delivery.id))?.qualified, true);
        const memory = await new DistributionVideoMemory(db, activationId).read(viewer, [key]);
        assert.equal(memory.seenVideoKeys.has(key), true);
        const home = { ...delivery, id: randomUUID(), surface: "home" as const };
        assert.ok(await tracking.issue(viewer, home));
        const homeRow = await tracking.currentExposure(viewer, home.id);
        assert.equal(homeRow?.video_key, key);
        assert.equal(homeRow?.context_key, exposureContextKey("home", ""));
        assert.equal(homeRow?.qualified, false);
        assert.equal(
          await db.distribution_video_memory.count({
            where: { activation_id: activationId, video_key: key },
          }),
          1,
        );
      },
    );

    await t.test(
      "profile visits and direct WhatsApp resolve the same professional with private attribution",
      async () => {
        const eventId = randomUUID();
        assert.equal(await entries.record(viewer, { eventId, exposureId: delivery.id }), true);
        assert.equal(await entries.record(viewer, { eventId, exposureId: delivery.id }), true);
        assert.deepEqual(
          await entries.contactOrigin(viewer, professionalId, { exposureId: delivery.id }),
          {
            distribution_exposure_id: delivery.id,
            distribution_profile_entry_id: null,
          },
        );
        assert.deepEqual(
          await entries.contactOrigin(viewer, professionalId, { fromProfile: true }),
          {
            distribution_exposure_id: delivery.id,
            distribution_profile_entry_id: eventId,
          },
        );
        assert.equal(
          await entries.contactOrigin(viewer, userId, { exposureId: delivery.id }),
          null,
        );
        assert.equal(
          await tracking.currentExposure(
            { userId: null, visitorKey: randomUUID(), measurementAllowed: true },
            delivery.id,
          ),
          null,
        );
        assert.equal(
          await tracking.currentExposure({ ...viewer, measurementAllowed: false }, delivery.id),
          null,
        );
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          0,
        );
      },
    );

    await t.test(
      "favorite requires the actual mutation and post-only actions cannot be fabricated",
      async () => {
        assert.equal(
          await actions.record(viewer, { exposureId: delivery.id, action: "favoriteProfessional" }),
          false,
        );
        await db.psychologist_favorite.create({
          data: { user_id: userId, psychologist_id: professionalId },
        });
        assert.equal(
          await actions.record(viewer, { exposureId: delivery.id, action: "favoriteProfessional" }),
          true,
        );
        assert.equal(
          await actions.record(viewer, { exposureId: delivery.id, action: "favoriteProfessional" }),
          true,
        );
        for (const action of ["save", "useful", "share"])
          assert.equal(await actions.record(viewer, { exposureId: delivery.id, action }), false);
        assert.equal(
          await db.distribution_video_action.count({ where: { exposure_id: delivery.id } }),
          1,
        );
      },
    );

    await t.test("replacement, removal and revoked consent invalidate old delivery", async () => {
      const replacement = await db.video_asset.create({
        data: {
          owner_id: professionalId,
          context_id: profileId,
          purpose: "profile_presentation",
          status: "ready",
          provider_uid: randomUUID(),
          mime_type: "video/mp4",
          size_bytes: 100,
          upload_expires_at: new Date(),
          duration_seconds: 60,
        },
      });
      await db.psychologist_profile.update({
        where: { id: profileId },
        data: { video_url: videoAssetPlaybackReference(replacement.id) },
      });
      assert.equal(await tracking.currentExposure(viewer, delivery.id), null);
      assert.equal(
        await tracking.issue(viewer, {
          ...delivery,
          id: randomUUID(),
          expectedMediaUrl: candidate.mediaUrl,
        }),
        null,
      );
      const changed = await catalog.lookup(professionalId);
      assert.ok(changed);
      assert.notEqual(exposureVideoKey(changed), key);
      await db.psychologist_profile.update({
        where: { id: profileId },
        data: { video_url: candidate.mediaUrl },
      });
      await db.video_asset.update({ where: { id: asset.id }, data: { deleted: true } });
      assert.equal(await tracking.currentExposure(viewer, delivery.id), null);
      await db.video_asset.update({ where: { id: asset.id }, data: { deleted: false } });
      await db.marketing_consent.update({
        where: { user_id: userId },
        data: { revoked_at: new Date() },
      });
      assert.equal(await tracking.currentExposure(viewer, delivery.id), null);
      assert.equal(
        await entries.record(viewer, { eventId: randomUUID(), exposureId: delivery.id }),
        false,
      );
    });
  } finally {
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: [professionalId, userId] } } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
