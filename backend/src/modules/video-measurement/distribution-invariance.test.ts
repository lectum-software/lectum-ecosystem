import assert from "node:assert/strict";
import { test } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import type { ContactedProfessionalsRepository } from "@/modules/video-distribution/contacted-professionals-repository";
import type { DistributionExposureTracking } from "@/modules/video-distribution/exposure-tracking-service";
import type { DistributionFeedProfessionalsRepository } from "@/modules/video-distribution/feed-professionals-repository";
import type { DistributionFeedStateRepository } from "@/modules/video-distribution/feed-state-repository";
import type { DistributionObservedFeedBatch } from "@/modules/video-distribution/observed-feed-batch-service";
import { DistributionPersistedFeedFlow } from "@/modules/video-distribution/persisted-feed-flow";
import { deliveryWriteHealth, recordMeasurementDelivery } from "./delivery";

test("measurement success, exception and disabled collection cannot change committed selection", async () => {
  const candidate = {
    professionalId: "pro",
    postId: "post",
    replyId: null,
    mediaId: null,
    mediaUrl: "video",
    communitySlug: "theme",
    kind: "original" as const,
  };
  const member = {
    professionalId: "pro",
    videoId: "video",
    postId: "post",
    kind: "original" as const,
    reason: "queue" as const,
    interestedBatches: 0,
    weakBatches: 0,
    candidate,
  };
  const state = {
    id: "state",
    revision: 0,
    startedAt: new Date(0),
    batchNumber: 1,
    members: [{ ...member, exposureId: "exposure", closed: false }],
    history: { deliveredVideoIds: ["video"], recentPostIds: ["post"] },
  };
  const create = async (
    observer: ConstructorParameters<typeof DistributionPersistedFeedFlow>[6],
  ) => {
    let calls = 0;
    const flow = new DistributionPersistedFeedFlow(
      {
        latest: async () => null,
        create: async () => state,
      } as unknown as DistributionFeedStateRepository,
      {
        next: async () => {
          calls++;
          return { status: "ready", members: [member] };
        },
      } as unknown as DistributionObservedFeedBatch,
      {
        issue: async () => ({ exposureId: "exposure" }),
      } as unknown as DistributionExposureTracking,
      {
        list: async () => ({ permitted: true, professionalIds: new Set() }),
      } as unknown as ContactedProfessionalsRepository,
      { list: async () => ["pro"] } as unknown as DistributionFeedProfessionalsRepository,
      { surface: "home", communitySlug: null },
      observer,
    );
    const result = await flow.start(
      { userId: null, visitorKey: "visitor", measurementAllowed: true },
      { hiddenProfessionalIds: new Set() },
    );
    assert.equal(calls, 1);
    return result;
  };
  const baseline = await create(undefined);
  let observed = 0;
  assert.deepEqual(
    await create((selection, members, s, offset) => {
      observed++;
      assert.equal(selection.members[0].reason, "queue");
      assert.equal(members[0].exposureId, "exposure");
      assert.equal(s.batchNumber, 1);
      assert.equal(offset, 0);
    }),
    baseline,
  );
  assert.equal(observed, 1);
  assert.deepEqual(
    await create(() => {
      throw new Error("measurement storage failed");
    }),
    baseline,
  );
  const prior = process.env.MUSE_VIDEO_MEASUREMENT_ENABLED;
  process.env.MUSE_VIDEO_MEASUREMENT_ENABLED = "false";
  const before = deliveryWriteHealth();
  recordMeasurementDelivery({} as PrismaClient, {
    exposureId: "not-persisted",
    videoAssetId: null,
    communitySlug: null,
    surface: "home",
    reason: "queue",
  });
  assert.deepEqual(deliveryWriteHealth(), before);
  if (prior === undefined) delete process.env.MUSE_VIDEO_MEASUREMENT_ENABLED;
  else process.env.MUSE_VIDEO_MEASUREMENT_ENABLED = prior;
});
