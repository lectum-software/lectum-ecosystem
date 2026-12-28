import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { MARKETING_CONSENT_POLICY } from "@/modules/marketing/consent-policy";
import type { DistributionViewer } from "./contacted-professionals-repository";
import { DistributionExposureTracking } from "./exposure-tracking-service";
import { DistributionFeedStateRepository, FEED_STATE_RETENTION_MS } from "./feed-state-repository";
import type { ObservedFeedMember } from "./observed-feed-batch-service";

export async function testFeedState(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  viewer: DistributionViewer,
  previous: ObservedFeedMember[],
) {
  const repo = new DistributionFeedStateRepository(db, activationId);
  const context = { surface: "home" as const, communitySlug: null };
  const created = await repo.create(viewer, context, previous);
  assert.ok(created);
  const other = { ...viewer, visitorKey: randomUUID() };
  await t.test(
    "authenticated state requires live consent and is deleted with its account",
    async () => {
      const userId = randomUUID();
      await db.user.create({
        data: { id: userId, name: "QA", email: `${userId}@example.invalid`, role: "paciente" },
      });
      try {
        await db.marketing_consent.create({
          data: {
            user_id: userId,
            document_version: MARKETING_CONSENT_POLICY.documentVersion,
            granted_at: new Date(),
            expires_at: new Date(Date.now() + 86_400_000),
          },
        });
        const actor = { ...viewer, userId };
        const exposureId = randomUUID();
        assert.ok(
          await new DistributionExposureTracking(db, activationId).issue(actor, {
            ...previous[0].candidate,
            id: exposureId,
            issuedAt: new Date(),
            surface: "home",
          }),
        );
        const state = await repo.create(actor, context, [{ ...previous[0], exposureId }]);
        assert.ok(state);
        assert.deepEqual(await repo.read(actor, context, state.id), state);
        assert.deepEqual(await repo.latest({ ...actor, visitorKey: randomUUID() }, context), state);
        assert.equal(await repo.read(viewer, context, state.id), null);
        await db.user.update({ where: { id: userId }, data: { active: false } });
        assert.equal(await repo.latest(actor, context), null);
        assert.equal(await repo.read(actor, context, state.id), null);
        assert.deepEqual(await repo.closeObservation(actor, state.id, 0, exposureId), {
          status: "unavailable",
        });
        await db.user.update({ where: { id: userId }, data: { active: true } });
        await db.marketing_consent.update({
          where: { user_id: userId },
          data: { revoked_at: new Date() },
        });
        assert.equal(await repo.read(actor, context, state.id), null);
        assert.equal(await repo.replace(actor, context, state.id, 0, []), null);
        assert.equal(await repo.latest(actor, context), null);
        assert.deepEqual(await repo.closeObservation(actor, state.id, 0, exposureId), {
          status: "unavailable",
        });
        await db.user.delete({ where: { id: userId } });
        assert.equal(
          await db.distribution_feed_state.findUnique({ where: { id: state.id } }),
          null,
        );
      } finally {
        await db.user.deleteMany({ where: { id: userId } });
      }
    },
  );
  await t.test("snapshot survives a repository restart with its progress", async () => {
    const restarted = new DistributionFeedStateRepository(db, activationId);
    assert.deepEqual(await restarted.read(viewer, context, created.id), created);
    assert.equal(created.revision, 0);
    assert.equal(created.batchNumber, 1);
    assert.deepEqual(
      created.members.map((m) => m.exposureId),
      previous.map((m) => m.exposureId),
    );
  });
  await t.test(
    "other visitor, account, context and activation cannot read or write it",
    async () => {
      assert.equal(await repo.read(other, context, created.id), null);
      assert.equal(await repo.replace(other, context, created.id, 0, []), null);
      assert.equal(await repo.create(other, context, previous), null);
      assert.equal(
        await repo.read({ ...viewer, userId: previous[0].professionalId }, context, created.id),
        null,
      );
      assert.equal(
        await repo.read(
          viewer,
          { surface: "community", communitySlug: previous[0].candidate.communitySlug },
          created.id,
        ),
        null,
      );
      assert.equal(
        await repo.create(viewer, { surface: "community", communitySlug: "wrong" }, previous),
        null,
      );
      const different = new DistributionFeedStateRepository(db, randomUUID());
      assert.equal(await different.read(viewer, context, created.id), null);
      assert.equal(await different.create(viewer, context, previous), null);
      assert.deepEqual(
        await different.closeObservation(viewer, created.id, 0, previous[0].exposureId),
        {
          status: "unavailable",
        },
      );
    },
  );
  await t.test("revoked permission and claimed logged-out browser cannot reuse state", async () => {
    const denied = { ...viewer, measurementAllowed: false };
    assert.equal(await repo.read(denied, context, created.id), null);
    assert.equal(await repo.replace(denied, context, created.id, 0, previous), null);
    assert.equal(await repo.create(denied, context, previous), null);
    const visitorKey = `v:${viewer.visitorKey}`;
    await db.distribution_visitor_claim.create({
      data: { visitor_key: visitorKey, user_id: previous[0].professionalId },
    });
    try {
      assert.equal(await repo.read(viewer, context, created.id), null);
      assert.equal(await repo.replace(viewer, context, created.id, 0, previous), null);
      assert.equal(await repo.create(viewer, context, previous), null);
      assert.deepEqual(await repo.closeObservation(viewer, created.id, 0, previous[0].exposureId), {
        status: "unavailable",
      });
    } finally {
      await db.distribution_visitor_claim.delete({ where: { visitor_key: visitorKey } });
    }
  });
  await t.test(
    "persisted delivery binding rejects substitution and duplicate members",
    async () => {
      assert.equal(
        await repo.create(viewer, context, [
          { ...previous[0], exposureId: previous[1].exposureId },
        ]),
        null,
      );
      assert.equal(
        await repo.replace(viewer, context, created.id, 0, [
          { ...previous[0], exposureId: randomUUID() },
        ]),
        null,
      );
      await assert.rejects(() => repo.create(viewer, context, [previous[0], previous[0]]));
      await assert.rejects(() =>
        repo.create(viewer, context, [{ ...previous[0], interestedBatches: -1 }]),
      );
      await assert.rejects(() =>
        repo.create(viewer, context, [{ ...previous[0], videoId: "wrong" }]),
      );
    },
  );
  await t.test("concurrent advances have one winner; stale retries cannot undo it", async () => {
    const changed = previous.map((m) => ({ ...m, closed: true }));
    const results = await Promise.all([
      repo.replace(viewer, context, created.id, 0, changed),
      repo.replace(viewer, context, created.id, 0, previous),
    ]);
    assert.equal(results.filter(Boolean).length, 1);
    const winner = results.find(Boolean);
    assert.ok(winner);
    assert.equal(winner.revision, 1);
    assert.equal(winner.batchNumber, 2);
    assert.deepEqual(await repo.read(viewer, context, created.id), winner);
    assert.equal(await repo.replace(viewer, context, created.id, 0, previous), null);
    assert.deepEqual(await repo.read(viewer, context, created.id), winner);
  });
  await t.test("batch count survives closures, retries, short batches and exhaustion", async () => {
    const isolated = await repo.create(viewer, context, [previous[0]]);
    assert.ok(isolated);
    try {
      const exposureId = previous[0].exposureId;
      assert.deepEqual(await repo.closeObservation(viewer, isolated.id, 0, exposureId), {
        status: "accepted",
        revision: 1,
      });
      assert.deepEqual(await repo.closeObservation(viewer, isolated.id, 0, exposureId), {
        status: "accepted",
        revision: 1,
      });
      const resumed = await repo.read(viewer, context, isolated.id);
      assert.equal(resumed?.batchNumber, 1);
      const second = await repo.replace(viewer, context, isolated.id, 1, [previous[1]]);
      assert.equal(second?.batchNumber, 2);
      const third = await repo.replace(viewer, context, isolated.id, 2, [previous[0]]);
      assert.equal(third?.batchNumber, 3);
      const empty = await repo.replace(viewer, context, isolated.id, 3, []);
      assert.equal(empty?.batchNumber, 3);
      assert.equal(await repo.replace(viewer, context, isolated.id, 3, previous), null);
      assert.deepEqual(
        await new DistributionFeedStateRepository(db, activationId).read(
          viewer,
          context,
          isolated.id,
        ),
        empty,
      );
      const fourth = await repo.replace(viewer, context, isolated.id, 4, [previous[1]]);
      assert.equal(fourth?.batchNumber, 4);
    } finally {
      await db.distribution_feed_state.delete({ where: { id: isolated.id } });
    }
  });
  await t.test(
    "empty starts and legacy unknown batches never anticipate the third batch",
    async () => {
      const empty = await repo.create(viewer, context, []);
      assert.ok(empty);
      try {
        assert.equal(empty.batchNumber, 0);
        const first = await repo.replace(viewer, context, empty.id, 0, [previous[0]]);
        assert.equal(first?.batchNumber, 1);
        await db.distribution_feed_state.update({
          where: { id: empty.id },
          data: { batch_number: null },
        });
        assert.equal((await repo.read(viewer, context, empty.id))?.batchNumber, null);
        const restarted = await repo.replace(viewer, context, empty.id, 1, [previous[1]]);
        assert.equal(restarted?.batchNumber, 1);
        await db.distribution_feed_state.update({
          where: { id: empty.id },
          data: { batch_number: 2_147_483_647 },
        });
        assert.equal(await repo.replace(viewer, context, empty.id, 2, previous), null);
      } finally {
        await db.distribution_feed_state.delete({ where: { id: empty.id } });
      }
    },
  );
  await t.test(
    "expiry never slides and cleanup preserves reserved IDs without deleting evidence",
    async () => {
      const duplicate = await repo.create(viewer, context, previous);
      assert.ok(duplicate);
      const before = await db.distribution_feed_state.findUniqueOrThrow({
        where: { id: created.id },
      });
      assert.equal(
        before.expires_at.getTime() - before.created_at.getTime(),
        FEED_STATE_RETENTION_MS,
      );
      await repo.replace(viewer, context, created.id, 1, previous);
      const after = await db.distribution_feed_state.findUniqueOrThrow({
        where: { id: created.id },
      });
      assert.equal(after.expires_at.getTime(), before.expires_at.getTime());
      const expired = new DistributionFeedStateRepository(
        db,
        activationId,
        undefined,
        () => new Date(Date.now() + FEED_STATE_RETENTION_MS + 1),
      );
      assert.equal(await expired.read(viewer, context, created.id), null);
      assert.equal(await expired.replace(viewer, context, created.id, 2, previous), null);
      const exposureCount = await db.distribution_video_exposure.count({
        where: { activation_id: activationId },
      });
      assert.equal(await repo.clearExpired(), 0);
      assert.equal(await expired.clearExpired(1), 1);
      assert.equal(await expired.clearExpired(1), 1);
      assert.equal(await expired.clearExpired(1), 0);
      for (const id of [created.id, duplicate.id]) {
        assert.equal(await repo.isReserved(id), true);
        assert.equal(await repo.create(viewer, context, previous, id), null);
        const tombstone = await db.distribution_feed_state.findUniqueOrThrow({ where: { id } });
        assert.deepEqual(tombstone.members, []);
        assert.equal(tombstone.batch_number, 0);
        assert.equal(await db.distribution_feed_delivery.count({ where: { state_id: id } }), 0);
      }
      assert.equal(
        await db.distribution_video_exposure.count({ where: { activation_id: activationId } }),
        exposureCount,
      );
      await assert.rejects(() => expired.clearExpired(1001));
      await assert.rejects(() => expired.clearExpired(0));
    },
  );
}
