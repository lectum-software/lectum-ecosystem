import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import {
  DistributionExplorationBudgets,
  type ExplorationChoice,
  prepareExplorationCommit,
} from "./exploration-budget-repository";
import { chooseVideoPool } from "./exploration-policy";
import { exposureContextKey } from "./exposure-context";
import { exposureVideoKey } from "./exposure-video-identity";
import { feedCandidateKey } from "./feed-batch-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionFeedStateRepository } from "./feed-state-repository";
import type { ObservedFeedMember } from "./observed-feed-batch-service";
import { createPersistedFeedFlow } from "./persisted-feed-flow";

test("exploration choices commit with feed state and survive retries without creating results", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const ids = Array.from({ length: 5 }, () => randomUUID());
  const communityId = randomUUID();
  const planId = randomUUID();
  const repo = new DistributionFeedStateRepository(db, activationId);
  const budgets = new DistributionExplorationBudgets(db, activationId);
  const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
  const context = { surface: "home" as const, communitySlug: null };
  const makeMembers = async (suffix: string, actor = viewer) => {
    const members: ObservedFeedMember[] = ids.map((professionalId) => {
      const candidate = {
        professionalId,
        postId: `${professionalId}-${suffix}`,
        replyId: null,
        mediaId: null,
        mediaUrl: videoAssetPlaybackReference(randomUUID()),
        communitySlug: "qa",
        kind: "original" as const,
      };
      return {
        professionalId,
        videoId: feedCandidateKey(candidate),
        exposureId: randomUUID(),
        interestedBatches: 0,
        weakBatches: 0,
        closed: false,
        candidate,
      };
    });
    await db.distribution_video_exposure.createMany({
      data: members.map((member) => ({
        id: member.exposureId,
        activation_id: activationId,
        professional_id: member.professionalId,
        visitor_key: `v:${actor.visitorKey}`,
        video_key: exposureVideoKey(member.candidate),
        context_key: exposureContextKey("home", "qa"),
        issued_at: new Date(),
      })),
    });
    return members;
  };
  const plans = async (
    members: ObservedFeedMember[],
    offset: number,
  ): Promise<ExplorationChoice[]> => {
    const snapshot = await budgets.read(ids);
    return members.map((member, index) => {
      const budget = {
        ...snapshot.get(member.professionalId)!,
        feedPosition: offset + index + 1,
        hasConsolidatedVideo: true,
        hasUntestedVideo: true,
      };
      return {
        ...budget,
        professionalId: member.professionalId,
        videoId: member.videoId,
        pool: chooseVideoPool(budget),
      };
    });
  };
  try {
    await db.distribution_activation.create({ data: { id: activationId } });
    await db.user.createMany({
      data: ids.map((id) => ({
        id,
        name: "QA",
        email: `${id}@example.invalid`,
        role: "psicologo",
      })),
    });
    await db.distribution_exploration_budget.createMany({
      data: ids.map((id) => ({
        activation_id: activationId,
        professional_id: id,
        selections: 4n,
        explorations: 0n,
      })),
    });
    const members = await makeMembers("first");
    const choices = await plans(members, 0);
    const stateId = randomUUID();
    const state = await repo.create(viewer, context, members, stateId, undefined, choices);
    assert.ok(state);
    await t.test(
      "protected opening is not billed and resume/retry do not spend twice",
      async () => {
        const snapshot = await budgets.read(ids);
        assert.deepEqual(
          ids.map((id) => snapshot.get(id)),
          [
            ...Array.from({ length: 3 }, () => ({
              previousSelections: 4,
              previousExplorations: 0,
            })),
            ...Array.from({ length: 2 }, () => ({
              previousSelections: 5,
              previousExplorations: 1,
            })),
          ],
        );
        assert.equal(
          await repo.create(viewer, context, members, stateId, undefined, choices),
          null,
        );
        assert.deepEqual(await repo.read(viewer, context, stateId), state);
        assert.deepEqual(await budgets.read(ids), snapshot);
        assert.equal(
          await db.distribution_video_exposure.count({
            where: { activation_id: activationId, qualified: true },
          }),
          0,
        );
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
          0,
        );
      },
    );
    await t.test(
      "advance commits one winner and rejects a stale revision without spending",
      async () => {
        const next = await makeMembers("second");
        const plan = await plans(next, 5);
        const results = await Promise.all([
          repo.replace(viewer, context, stateId, 0, next, plan),
          repo.replace(viewer, context, stateId, 0, next, plan),
        ]);
        assert.equal(results.filter(Boolean).length, 1);
        const snapshot = await budgets.read(ids);
        assert.deepEqual(
          ids.map((id) => snapshot.get(id)?.previousSelections),
          [5, 5, 5, 6, 6],
        );
        assert.deepEqual(
          ids.map((id) => snapshot.get(id)?.previousExplorations),
          [1, 1, 1, 1, 1],
        );
        assert.equal(await repo.replace(viewer, context, stateId, 0, next, plan), null);
        assert.deepEqual(await budgets.read(ids), snapshot);
      },
    );
    await t.test(
      "different owners compete for the same professional budget atomically",
      async () => {
        const other = { ...viewer, visitorKey: randomUUID() };
        const a = await makeMembers("parallel-a");
        const b = await makeMembers("parallel-b", other);
        const planA = await plans(a, 0);
        const planB = await plans(b, 0);
        const aId = randomUUID();
        const bId = randomUUID();
        const result = await Promise.allSettled([
          repo.create(viewer, context, a, aId, undefined, planA),
          repo.create(other, context, b, bId, undefined, planB),
        ]);
        assert.equal(
          result.filter((value) => value.status === "fulfilled" && value.value).length,
          1,
        );
        assert.equal(result.filter((value) => value.status === "rejected").length, 1);
        const loser =
          result[0].status === "fulfilled" && result[0].value
            ? { actor: other, members: b, id: bId }
            : { actor: viewer, members: a, id: aId };
        assert.equal(await repo.read(loser.actor, context, loser.id), null);
        const retry = await repo.create(
          loser.actor,
          context,
          loser.members,
          loser.id,
          undefined,
          await plans(loser.members, 0),
        );
        assert.ok(retry);
        const snapshot = await budgets.read(ids);
        assert.deepEqual(
          ids.map((id) => snapshot.get(id)?.previousSelections),
          [5, 5, 5, 8, 8],
        );
      },
    );
    await t.test(
      "failed transaction rolls back budget and invalid plans cannot charge",
      async () => {
        const members = await makeMembers("rollback");
        const choices = await plans(members, 5);
        const snapshot = await budgets.read(ids);
        await assert.rejects(
          db.$transaction(async (tx) => {
            const commit = await prepareExplorationCommit(tx, activationId, choices, members, 5);
            assert.ok(commit);
            await commit();
            throw new Error("rollback-fixture");
          }),
          /rollback-fixture/,
        );
        assert.deepEqual(await budgets.read(ids), snapshot);
        await assert.rejects(
          repo.create(viewer, context, members, randomUUID(), undefined, choices),
          /Invalid exploration selection/,
        );
        assert.equal(
          await repo.create(
            { ...viewer, measurementAllowed: false },
            context,
            members,
            randomUUID(),
            undefined,
            await plans(members, 0),
          ),
          null,
        );
        assert.deepEqual(await budgets.read(ids), snapshot);
        const exposure = await db.distribution_video_exposure.findUniqueOrThrow({
          where: { id: members[0].exposureId },
        });
        assert.equal(exposure.qualified, false);
        await db.distribution_video_exposure.update({
          where: { id: exposure.id },
          data: { effective_ms: 1000 },
        });
        assert.deepEqual(
          await budgets.read(ids),
          snapshot,
          "a skip does not refund a committed selection",
        );
      },
    );
    await t.test("database guard rejects exploration beyond twenty percent", async () => {
      await assert.rejects(
        db.distribution_exploration_budget.update({
          where: {
            activation_id_professional_id: { activation_id: activationId, professional_id: ids[0] },
          },
          data: { explorations: 2n },
        }),
      );
    });
    await t.test(
      "presentation leaves response budgets unchanged and preserves actual slot positions",
      async () => {
        const members = await makeMembers("presentation-slots");
        const mixed = members.map((member, index) => ({
          ...member,
          candidate: { kind: index === 0 ? "presentation" : "original" },
        }));
        const choices = (await plans(members, 5)).slice(1);
        const before = await budgets.read(ids);
        await assert.rejects(
          db.$transaction((tx) =>
            prepareExplorationCommit(
              tx,
              activationId,
              choices.map((choice) => ({ ...choice, feedPosition: choice.feedPosition - 1 })),
              mixed,
              5,
            ),
          ),
          /Invalid exploration selection/,
        );
        await assert.rejects(
          db.$transaction((tx) =>
            prepareExplorationCommit(tx, activationId, choices.slice(1), mixed, 5),
          ),
          /Invalid exploration selection/,
        );
        await db.$transaction(async (tx) => {
          const commit = await prepareExplorationCommit(tx, activationId, choices, mixed, 5);
          assert.ok(commit);
          await commit();
        });
        const after = await budgets.read(ids);
        assert.deepEqual(after.get(ids[0]), before.get(ids[0]));
        for (const id of ids.slice(1))
          assert.equal(after.get(id)!.previousSelections, before.get(id)!.previousSelections + 1);
      },
    );
    await t.test(
      "runtime persists real catalog selection and retries without extra budget",
      async () => {
        const slug = `qa-${communityId}`;
        await db.community.create({ data: { id: communityId, slug, name: "QA exploration" } });
        await db.subscription_plan.create({
          data: { id: planId, slug: `qa-${planId}`, name: "QA" },
        });
        await db.distribution_exploration_budget.updateMany({
          where: { activation_id: activationId },
          data: { selections: 4n, explorations: 0n },
        });
        const proven = new Set<string>();
        const from = new Date(Date.now() - 60_000);
        for (const [position, id] of ids.entries()) {
          await db.psychologist_profile.create({
            data: {
              user_id: id,
              published: true,
              crp_status: "aprovado",
              subscriptions: { create: { plan_id: planId, status: "ativa" } },
            },
          });
          await db.distribution_initial_position.create({
            data: { activation_id: activationId, professional_id: id, position },
          });
          for (let n = 0; n < 2; n++) {
            const asset = await db.video_asset.create({
              data: {
                owner_id: id,
                purpose: "community_post",
                context_id: slug,
                status: "ready",
                provider_uid: randomUUID(),
                mime_type: "video/mp4",
                size_bytes: 100,
                duration_seconds: 30,
                upload_expires_at: new Date(),
              },
            });
            await db.community_post.create({
              data: {
                author_id: id,
                community_id: communityId,
                title: "QA",
                content: "QA",
                media_type: "video",
                media_url: videoAssetPlaybackReference(asset.id),
              },
            });
          }
          const catalog = await new DistributionFeedCandidatesRepository(db).page({
            professionalId: id,
            communitySlug: slug,
            kind: "original",
          });
          const candidate = catalog.candidates[1];
          assert.ok(candidate);
          proven.add(feedCandidateKey(candidate));
          await db.distribution_video_exposure.createMany({
            data: Array.from({ length: 30 }, () => ({
              id: randomUUID(),
              activation_id: activationId,
              professional_id: id,
              visitor_key: `v:${randomUUID()}`,
              video_key: exposureVideoKey(candidate),
              context_key: exposureContextKey("home", slug),
              issued_at: new Date(),
              qualified: true,
              effective_ms: 5000,
            })),
          });
        }
        const flow = createPersistedFeedFlow(
          db,
          context,
          { from, until: new Date(Date.now() + 10_000) },
          activationId,
        );
        const actor = { ...viewer, visitorKey: randomUUID() };
        const request = { hiddenProfessionalIds: new Set<string>() };
        const id = randomUUID();
        const result = await flow.start(actor, request, id);
        assert.equal(result.status, "ready");
        if (result.status !== "ready") return;
        assert.equal(result.state.members.length, 5);
        assert.deepEqual(
          result.state.members.map((member) => proven.has(member.videoId)),
          [true, true, true, false, false],
        );
        const snapshot = await budgets.read(ids);
        assert.deepEqual(
          ids.map((id) => snapshot.get(id)?.previousSelections),
          [4, 4, 4, 5, 5],
        );
        assert.deepEqual(await flow.start(actor, request, id), result);
        assert.deepEqual(await flow.current(actor, id, request), result);
        assert.deepEqual(await budgets.read(ids), snapshot);
        const deliveries = await db.distribution_video_exposure.findMany({
          where: { id: { in: result.state.members.map((m) => m.exposureId) } },
        });
        assert.ok(deliveries.every((row) => !row.qualified && row.effective_ms === 0));
      },
    );
  } finally {
    await db.distribution_feed_state.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.community.deleteMany({ where: { id: communityId } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.subscription_plan.deleteMany({ where: { id: planId } });
    await db.$disconnect();
  }
});
