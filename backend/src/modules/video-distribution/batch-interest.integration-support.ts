import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { DistributionBatchInterest } from "./batch-interest-service";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionProfileEntries } from "./profile-entry-service";

export async function verifyBatchInterest(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionalId: string,
  patientId: string,
  communitySlug: string,
) {
  const catalog = new DistributionFeedCandidatesRepository(db);
  const candidate = (await catalog.page({ professionalId, kind: "original", communitySlug }))
    .candidates[0];
  assert.ok(candidate);
  const assetId = videoAssetIdFromReference(candidate.mediaUrl);
  assert.ok(assetId);
  const asset = await db.video_asset.findUniqueOrThrow({ where: { id: assetId } });
  const issuedAt = new Date();
  const now = () => new Date(issuedAt.getTime() + 120_000);
  const viewer = { userId: patientId, visitorKey: null, measurementAllowed: true };
  const allowed = async () => true;
  const reader = new DistributionBatchInterest(db, activationId, allowed, now);
  const tracking = new DistributionExposureTracking(db, activationId, allowed, now);
  const profiles = new DistributionProfileEntries(db, activationId, allowed, now);
  const ids: string[] = [];
  const issue = async (duration = 30) => {
    await db.video_asset.update({ where: { id: assetId }, data: { duration_seconds: duration } });
    const id = randomUUID();
    ids.push(id);
    assert.deepEqual(
      await tracking.issue(viewer, { ...candidate, id, issuedAt, surface: "home" }),
      { exposureId: id },
    );
    return id;
  };
  const heartbeat = async (id: string, milliseconds: number, visibleFraction = 0.8) => {
    assert.equal(
      await tracking.heartbeat(viewer, {
        exposureId: id,
        intervals: [
          {
            startMs: 0,
            endMs: milliseconds,
            mediaStartMs: 0,
            mediaEndMs: milliseconds,
            playbackRate: 1,
            playing: true,
            buffering: false,
            documentVisible: true,
            visibleFraction,
          },
        ],
      }),
      "updated",
    );
  };
  const evidence = async (id: string) => (await reader.read(viewer, [id])).get(id)!;
  try {
    await t.test(
      "missing retention is unknown, and profile entry alone establishes interest",
      async () => {
        const id = await issue();
        assert.equal((await evidence(id)).retentionInterest, null);
        assert.equal((await evidence(id)).interested, false);
        assert.equal(
          await profiles.record(viewer, { eventId: randomUUID(), exposureId: id }),
          true,
        );
        assert.equal((await evidence(id)).profileVisit, true);
        assert.equal((await evidence(id)).interested, true);
        const next = await issue();
        assert.equal((await evidence(next)).profileVisit, false);
        assert.equal((await evidence(next)).retentionInterest, null);
      },
    );
    await t.test(
      "retention requires the approved time, coverage and visibility thresholds",
      async () => {
        const short = await issue();
        await heartbeat(short, 14_999);
        assert.equal((await evidence(short)).retentionInterest, false);
        await heartbeat(short, 15_000);
        assert.equal((await evidence(short)).retentionInterest, true);
        const long = await issue(180);
        await heartbeat(long, 59_999);
        assert.equal((await evidence(long)).retentionInterest, false);
        await heartbeat(long, 60_000);
        assert.equal((await evidence(long)).retentionInterest, true);
        const obscured = await issue();
        await heartbeat(obscured, 20_000, 0.79);
        assert.equal((await evidence(obscured)).retentionInterest, false);
        assert.equal((await evidence(obscured)).qualified, false);
      },
    );
    await t.test(
      "another visitor, denied permission and another activation cannot read evidence",
      async () => {
        const id = await issue();
        assert.equal(
          (await reader.read({ ...viewer, userId: null, visitorKey: randomUUID() }, [id])).size,
          0,
        );
        assert.equal((await reader.read({ ...viewer, measurementAllowed: false }, [id])).size, 0);
        assert.equal(
          (
            await new DistributionBatchInterest(db, activationId, async () => false, now).read(
              viewer,
              [id],
            )
          ).size,
          0,
        );
        assert.equal(
          (await new DistributionBatchInterest(db, randomUUID(), allowed, now).read(viewer, [id]))
            .size,
          0,
        );
      },
    );
    await t.test(
      "unavailable video is excluded, and profile events outside delivery time are ignored",
      async () => {
        const id = await issue();
        await db.distribution_profile_entry.createMany({
          data: [
            { id: randomUUID(), exposure_id: id, occurred_at: new Date(issuedAt.getTime() - 1) },
            { id: randomUUID(), exposure_id: id, occurred_at: new Date(now().getTime() + 1) },
          ],
        });
        assert.equal((await evidence(id)).profileVisit, false);
        await db.video_asset.update({ where: { id: assetId }, data: { status: "processing" } });
        try {
          assert.equal((await reader.read(viewer, [id])).size, 0);
        } finally {
          await db.video_asset.update({ where: { id: assetId }, data: { status: asset.status } });
        }
      },
    );
    await t.test("batch read is bounded and rejects duplicate deliveries", async () => {
      assert.equal((await reader.read(viewer, [])).size, 0);
      await assert.rejects(() =>
        reader.read(
          viewer,
          Array.from({ length: 6 }, () => randomUUID()),
        ),
      );
      await assert.rejects(() => reader.read(viewer, ["same", "same"]));
      await assert.rejects(() => reader.read(viewer, [""]));
    });
  } finally {
    await db.distribution_video_exposure.deleteMany({ where: { id: { in: ids } } });
    await db.video_asset.update({
      where: { id: assetId },
      data: { duration_seconds: asset.duration_seconds },
    });
  }
}
