import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { presentFeedFlowResult } from "@/modules/api/private/community/feed-flow-presentation";
import { createPersistedFeedFlow } from "./persisted-feed-flow";
import { assertPresentationFeedHttp } from "./presentation-feed-http.integration-support";
import { DistributionProfileEntries } from "./profile-entry-service";

export async function testPresentationFeed(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionalId: string,
  communitySlug: string,
) {
  const profile = await db.psychologist_profile.findUniqueOrThrow({
    where: { user_id: professionalId },
    select: { id: true, video_url: true },
  });
  const asset = await db.video_asset.create({
    data: {
      owner_id: professionalId,
      purpose: "profile_presentation",
      context_id: profile.id,
      status: "ready",
      provider_uid: randomUUID(),
      mime_type: "video/mp4",
      size_bytes: 100,
      duration_seconds: 120,
      upload_expires_at: new Date(),
    },
  });
  try {
    await db.psychologist_profile.update({
      where: { id: profile.id },
      data: { video_url: videoAssetPlaybackReference(asset.id) },
    });
    for (const context of [
      { surface: "home" as const, communitySlug: null },
      { surface: "community" as const, communitySlug },
    ]) {
      await t.test(
        `presentation occupies the third interested batch in ${context.surface}`,
        async () => {
          const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
          const input = { hiddenProfessionalIds: new Set<string>(), allowPresentations: true };
          const ranking = {
            from: new Date(Date.now() - 180000),
            until: new Date(Date.now() + 120000),
          };
          const flow = createPersistedFeedFlow(db, context, ranking, activationId);
          const entries = new DistributionProfileEntries(db, activationId);
          const first = await flow.start(viewer, input);
          assert.equal(first.status, "ready");
          if (first.status !== "ready") throw new Error("Expected initial feed");
          let state = first.state;
          const markInterest = async () => {
            for (const member of state.members)
              assert.equal(
                await entries.record(viewer, {
                  exposureId: member.exposureId,
                  eventId: randomUUID(),
                }),
                true,
              );
          };
          assert.ok(state.members.every((m) => m.candidate.kind !== "presentation"));
          await markInterest();
          const second = await flow.advance(viewer, state.id, state.revision, input);
          assert.equal(second.status, "ready");
          if (second.status !== "ready") throw new Error("Expected second feed");
          state = second.state;
          assert.ok(state.members.every((m) => m.candidate.kind !== "presentation"));
          await markInterest();
          const beforeBudget = await db.distribution_exploration_budget.findMany({
            where: { activation_id: activationId, professional_id: professionalId },
          });
          const third = await flow.advance(viewer, state.id, state.revision, input);
          assert.equal(third.status, "ready");
          if (third.status !== "ready") throw new Error("Expected presentation batch");
          state = third.state;
          const intro = state.members.find((m) => m.professionalId === professionalId)!;
          assert.equal(intro.candidate.kind, "presentation");
          assert.equal(intro.candidate.postId, null);
          assert.equal(intro.candidate.communitySlug, "");
          assert.equal(intro.interestedBatches, 2);
          assert.ok(state.members.length <= 5);
          assert.equal(state.members.filter((m) => m.professionalId === professionalId).length, 1);
          assert.deepEqual(
            await db.distribution_exploration_budget.findMany({
              where: { activation_id: activationId, professional_id: professionalId },
            }),
            beforeBudget,
          );
          assert.equal(
            (
              await db.distribution_feed_delivery.findUniqueOrThrow({
                where: { state_id_video_id: { state_id: state.id, video_id: intro.videoId } },
              })
            ).post_id,
            null,
          );
          assert.ok(
            state.history.recentPostIds.every((id) => typeof id === "string" && id.length > 0),
          );
          assert.deepEqual(await flow.current(viewer, state.id, input), third);

          const legacy = await flow.current(viewer, state.id, { hiddenProfessionalIds: new Set() });
          assert.ok(legacy.status === "ready" || legacy.status === "exhausted");
          if (legacy.status === "ready" || legacy.status === "exhausted")
            assert.ok(legacy.state.members.every((m) => m.candidate.kind !== "presentation"));
          const publicResult = await presentFeedFlowResult(db, third, null);
          assert.ok(publicResult.status === "ready" || publicResult.status === "exhausted");
          if (publicResult.status === "ready" || publicResult.status === "exhausted")
            assert.ok(publicResult.videos.every((v) => v.professionalId !== professionalId));

          const capable = await presentFeedFlowResult(db, third, null, new Set(), true);
          assert.equal(capable.status, "ready");
          if (capable.status !== "ready") throw new Error("Expected capable presentation");
          assert.equal(
            capable.videos.find((v) => v.professionalId === professionalId)?.kind,
            "presentation",
          );
          assert.deepEqual(
            capable.videos.map((v) => v.professionalId),
            state.members.map((m) => m.professionalId),
          );
          await assertPresentationFeedHttp(
            db,
            activationId,
            viewer.visitorKey,
            state.id,
            context,
            professionalId,
          );

          await db.video_asset.update({ where: { id: asset.id }, data: { status: "processing" } });
          try {
            const stale = await presentFeedFlowResult(db, third, null, new Set(), true);
            if (stale.status === "ready" || stale.status === "exhausted")
              assert.ok(stale.videos.every((v) => v.kind !== "presentation"));
            const current = await flow.current(viewer, state.id, input);
            if (current.status === "ready" || current.status === "exhausted")
              assert.ok(current.state.members.every((m) => m.professionalId !== professionalId));
            for (const member of state.members.filter((m) => m !== intro))
              assert.equal(
                await entries.record(viewer, {
                  exposureId: member.exposureId,
                  eventId: randomUUID(),
                }),
                true,
              );
            const replacement = await flow.advance(viewer, state.id, state.revision, input);
            assert.equal(replacement.status, "ready");
            if (replacement.status !== "ready") throw new Error("Expected response fallback");
            const retained = replacement.state.members.find(
              (m) => m.professionalId === professionalId,
            )!;
            assert.ok(retained);
            assert.notEqual(retained.candidate.kind, "presentation");
            assert.equal(retained.interestedBatches, 2);
            assert.equal(retained.weakBatches, 0);
            assert.equal(
              replacement.state.history.deliveredVideoIds.filter((id) => id === intro.videoId)
                .length,
              1,
            );
          } finally {
            await db.video_asset.update({ where: { id: asset.id }, data: { status: "ready" } });
          }
        },
      );
    }
  } finally {
    await db.psychologist_profile.update({
      where: { id: profile.id },
      data: { video_url: profile.video_url },
    });
    await db.video_asset.delete({ where: { id: asset.id } });
  }
}
