import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { DistributionContactResults } from "./contact-results-repository";
import { exposureContextKey } from "./exposure-context";
import { DistributionExposureRepository } from "./exposure-repository";
import { exposureVideoKey } from "./exposure-video-identity";
import { feedCandidateKey } from "./feed-batch-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import {
  createConversionRankedFeedBatch,
  DistributionFeedConversionRanking,
} from "./feed-conversion-ranking";
import { DistributionLearningReset } from "./learning-reset-repository";
import { DistributionPerformanceEvidence } from "./performance-evidence-repository";
import { rememberVideoEvidence } from "./video-memory-repository";

export async function verifyFeedConversion(
  t: TestContext,
  db: PrismaClient,
  activationId: string,
  professionalId: string,
  slug: string,
) {
  const catalog = new DistributionFeedCandidatesRepository(db);
  const originals = await catalog.page({ professionalId, kind: "original", communitySlug: slug });
  const replies = await catalog.page({ professionalId, kind: "response", communitySlug: slug });
  const original = originals.candidates[0];
  const reply = replies.candidates[0];
  assert.ok(original && reply);
  const rows = [original, reply].map((row) => ({ ...row, key: feedCandidateKey(row) }));
  const issuedAt = new Date();
  const from = new Date(issuedAt.getTime() - 1000);
  const until = new Date(issuedAt.getTime() + 10_000);
  const context = { surface: "home" as const, from, until };
  const contextKey = exposureContextKey("home", slug);
  const exposures: string[] = [];
  const contacts: string[] = [];
  const extraPosts: string[] = [];
  const memoryVisitor = randomUUID();
  const store = new DistributionPerformanceEvidence(db, activationId);
  const ranking = new DistributionFeedConversionRanking(store);
  const add = async (videoKey: string, converted: boolean, key = contextKey) => {
    const id = randomUUID();
    const visitor = randomUUID();
    exposures.push(id);
    await db.distribution_video_exposure.create({
      data: {
        id,
        activation_id: activationId,
        professional_id: professionalId,
        visitor_key: `v:${visitor}`,
        video_key: videoKey,
        context_key: key,
        issued_at: issuedAt,
        qualified: true,
        effective_ms: 5000,
      },
    });
    if (converted) {
      const contact = await db.contact_request.create({
        data: {
          psychologist_id: professionalId,
          visitor_key: visitor,
          distribution_confirmed: true,
          distribution_exposure_id: id,
          createdAt: new Date(issuedAt.getTime() + 1),
        },
      });
      contacts.push(contact.id);
      await new DistributionContactResults(db, activationId).record(contact.id);
    }
    return id;
  };
  try {
    await t.test("absent baseline preserves order without invented scores", async () => {
      await add(exposureVideoKey(reply), true);
      assert.deepEqual(
        await ranking.rank(rows, context),
        rows.map((row) => row.key),
      );
      const disabled = new DistributionFeedConversionRanking(
        new DistributionPerformanceEvidence(db, randomUUID()),
      );
      assert.deepEqual(
        await disabled.rank(rows, context),
        rows.map((row) => row.key),
      );
    });
    await t.test(
      "real conversion outranks original post order with the approved prior",
      async () => {
        await add(exposureVideoKey(original), false);
        await add(`reference-${randomUUID()}`, false);
        assert.deepEqual(await ranking.rank(rows, context), [rows[1].key, rows[0].key]);
      },
    );
    await t.test("surface is isolated and replaced media never inherits old clicks", async () => {
      assert.deepEqual(
        await ranking.rank(rows, { ...context, surface: "community" }),
        rows.map((row) => row.key),
      );
      const changed = [
        rows[0],
        { ...rows[1], mediaUrl: videoAssetPlaybackReference(randomUUID()) },
      ];
      const replacedKey = exposureVideoKey(changed[1]);
      const replaced = await store.read({
        professionalId,
        contextKey,
        videoKeys: changed.map(exposureVideoKey),
        from,
        until,
      });
      assert.equal(replaced!.videos.get(replacedKey)!.conversion.conversions, 0);
      assert.equal(replaced!.videos.get(replacedKey)!.conversion.opportunities, 0);
    });
    await t.test(
      "contexts retain their slots instead of competing by incomparable rates",
      async () => {
        const other = {
          ...rows[0],
          key: randomUUID(),
          communitySlug: `other-${slug}`,
          postId: randomUUID(),
        };
        const mixed = [rows[0], other, rows[1]];
        assert.deepEqual(await ranking.rank(mixed, context), [rows[1].key, other.key, rows[0].key]);
      },
    );
    await t.test(
      "real composer selects the converting reply then respects consumed videos",
      async () => {
        const service = createConversionRankedFeedBatch(db, context, activationId);
        const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
        const request = {
          professionalIds: [professionalId],
          communitySlug: slug,
          previous: [],
          seenVideoIds: new Set<string>(),
          skippedVideoIds: new Set<string>(),
          hiddenProfessionalIds: new Set<string>(),
          recentPostIds: [],
        };
        const first = await service.next(viewer, request);
        assert.equal(first.status, "ready");
        assert.equal(first.members[0].videoId, rows[1].key);
        const next = await service.next(viewer, {
          ...request,
          seenVideoIds: new Set([rows[1].key]),
        });
        assert.equal(next.members[0].videoId, rows[0].key);
        const hidden = await service.next(viewer, {
          ...request,
          hiddenProfessionalIds: new Set([professionalId]),
        });
        assert.equal(hidden.members.length, 0);
      },
    );
    await t.test(
      "real memory reorders fresh, skipped and seen without hiding the catalog",
      async () => {
        const service = createConversionRankedFeedBatch(db, context, activationId);
        const viewer = { userId: null, visitorKey: memoryVisitor, measurementAllowed: true };
        const request = {
          professionalIds: [professionalId],
          communitySlug: slug,
          previous: [],
          seenVideoIds: new Set<string>(),
          skippedVideoIds: new Set<string>(),
          hiddenProfessionalIds: new Set<string>(),
          recentPostIds: [],
        };
        const issuedAt = new Date();
        const writer = new DistributionExposureRepository(
          db,
          activationId,
          async () => true,
          () => new Date(issuedAt.getTime() + 10000),
        );
        const measure = async (index: number, ms: number, closed = false) => {
          const id = randomUUID();
          exposures.push(id);
          assert.equal(
            await writer.record(
              viewer,
              {
                id,
                issuedAt,
                professionalId,
                videoKey: exposureVideoKey(rows[index]),
                contextKey,
                durationMs: 20000,
              },
              [
                {
                  startMs: 0,
                  endMs: ms,
                  mediaStartMs: 0,
                  mediaEndMs: ms,
                  playbackRate: 1,
                  visibleFraction: 0.8,
                  playing: true,
                  buffering: false,
                  documentVisible: true,
                },
              ],
            ),
            "created",
          );
          if (closed)
            await db.$transaction(async (tx) => {
              const row = await tx.distribution_video_exposure.findUniqueOrThrow({ where: { id } });
              await rememberVideoEvidence(tx, row, true);
            });
        };
        assert.equal((await service.next(viewer, request)).members[0].videoId, rows[1].key);
        await measure(1, 5000);
        assert.equal((await service.next(viewer, request)).members[0].videoId, rows[0].key);
        await measure(0, 1999, true);
        assert.equal((await service.next(viewer, request)).members[0].videoId, rows[0].key);
        const markers = await db.distribution_video_memory.findMany({
          where: { activation_id: activationId, visitor_key: `v:${memoryVisitor}` },
        });
        const currentFlow = {
          ...request,
          flowStartedAt: new Date(Math.min(...markers.map((m) => m.updated_at.getTime()))),
        };
        assert.equal((await service.next(viewer, currentFlow)).members.length, 0);
        assert.equal(
          (
            await service.next(viewer, {
              ...request,
              flowStartedAt: new Date(Math.max(...markers.map((m) => m.updated_at.getTime())) + 1),
            })
          ).members[0].videoId,
          rows[0].key,
          "an older memory still reorders but never permanently excludes",
        );
        assert.equal(
          (await service.next({ ...viewer, visitorKey: randomUUID() }, currentFlow)).members[0]
            .videoId,
          rows[1].key,
        );
        assert.equal(
          (await service.next({ ...viewer, measurementAllowed: false }, currentFlow)).members[0]
            .videoId,
          rows[1].key,
        );
        assert.equal(
          (await service.next(viewer, { ...request, skippedVideoIds: new Set([rows[0].key]) }))
            .members[0].videoId,
          rows[1].key,
        );
        assert.equal(
          (await service.next({ ...viewer, visitorKey: randomUUID() }, request)).members[0].videoId,
          rows[1].key,
        );
        assert.equal(
          (await service.next({ ...viewer, measurementAllowed: false }, request)).members[0]
            .videoId,
          rows[1].key,
        );
        const sessionId = randomUUID();
        const replacement = await db.video_asset.create({
          data: {
            owner_id: professionalId,
            purpose: "community_reply",
            context_id: reply.postId,
            status: "ready",
            provider_uid: randomUUID(),
            mime_type: "video/mp4",
            size_bytes: 100,
            upload_expires_at: new Date(),
          },
        });
        try {
          await db.post_reply.update({
            where: { id: reply.replyId! },
            data: { media_url: videoAssetPlaybackReference(replacement.id) },
          });
          const renewed = await service.next(viewer, request);
          assert.equal(renewed.members[0].videoId, rows[1].key);
          assert.equal(renewed.status, "ready");
          if (renewed.status === "ready")
            assert.equal(
              renewed.members[0].candidate.mediaUrl,
              videoAssetPlaybackReference(replacement.id),
            );
        } finally {
          await db.post_reply.update({
            where: { id: reply.replyId! },
            data: { media_url: reply.mediaUrl },
          });
          await db.video_asset.delete({ where: { id: replacement.id } });
        }
        await db.visitor_session.create({
          data: { visitor_id: memoryVisitor, session_id: sessionId },
        });
        assert.equal(
          await new DistributionLearningReset(db).reset({ visitorId: memoryVisitor, sessionId }),
          true,
        );
        assert.equal((await service.next(viewer, request)).members[0].videoId, rows[1].key);
      },
    );
    await t.test(
      "composed ranker uses confirmed auxiliary weights and keeps conversion primary",
      async () => {
        const key = exposureContextKey("community", slug);
        const a = await add(exposureVideoKey(original), false, key);
        const b = await add(exposureVideoKey(reply), false, key);
        await add(`reference-${randomUUID()}`, false, key);
        await db.distribution_video_action.createMany({
          data: [
            { exposure_id: a, action: "save", source_key: randomUUID(), occurred_at: issuedAt },
            {
              exposure_id: b,
              action: "favoriteProfessional",
              source_key: randomUUID(),
              occurred_at: issuedAt,
            },
          ],
        });
        const localContext = { ...context, surface: "community" as const };
        assert.deepEqual(await ranking.rank(rows, localContext), [rows[1].key, rows[0].key]);
        await add(exposureVideoKey(original), true, key);
        assert.deepEqual(await ranking.rank(rows, localContext), [rows[0].key, rows[1].key]);
      },
    );
    await t.test(
      "consolidation uses thirty qualified exposures and runtime protects the opening",
      async () => {
        const current = await store.read({
          professionalId,
          contextKey,
          videoKeys: rows.map(exposureVideoKey),
          from,
          until,
        });
        const count = current!.videos.get(exposureVideoKey(original))!.qualifiedOpportunities;
        for (let n = count; n < 29; n++) await add(exposureVideoKey(original), false);
        assert.equal(
          (await ranking.evaluate(rows, context)).consolidatedVideoIds.has(rows[0].key),
          false,
        );
        await add(exposureVideoKey(original), false);
        assert.equal(
          (await ranking.evaluate(rows, context)).consolidatedVideoIds.has(rows[0].key),
          true,
        );
        assert.equal(
          (await ranking.evaluate(rows, context)).consolidatedVideoIds.has(rows[1].key),
          false,
        );
        const service = createConversionRankedFeedBatch(db, context, activationId);
        const viewer = { userId: null, visitorKey: randomUUID(), measurementAllowed: true };
        const request = {
          professionalIds: [professionalId],
          communitySlug: slug,
          previous: [],
          seenVideoIds: new Set<string>(),
          skippedVideoIds: new Set<string>(),
          hiddenProfessionalIds: new Set<string>(),
          recentPostIds: [],
        };
        const protectedOpening = await service.next(viewer, request);
        assert.equal(protectedOpening.members[0].videoId, rows[0].key);
        await db.distribution_exploration_budget.create({
          data: {
            activation_id: activationId,
            professional_id: professionalId,
            selections: 4n,
            explorations: 0n,
          },
        });
        try {
          const exploration = await service.next(viewer, { ...request, feedPositionOffset: 3 });
          assert.equal(exploration.members[0].videoId, rows[1].key);
          assert.equal(exploration.status, "ready");
          if (exploration.status === "ready")
            assert.equal(exploration.explorationChoices?.[0].pool, "exploration");
          assert.equal(
            (
              await db.distribution_exploration_budget.findUniqueOrThrow({
                where: {
                  activation_id_professional_id: {
                    activation_id: activationId,
                    professional_id: professionalId,
                  },
                },
              })
            ).selections,
            4n,
            "selection without persisted delivery must not consume budget",
          );
        } finally {
          await db.distribution_exploration_budget.deleteMany({
            where: { activation_id: activationId, professional_id: professionalId },
          });
        }
      },
    );
    await t.test(
      "large portfolios share one baseline and invalid identities fail explicitly",
      async () => {
        const community = await db.community.findUniqueOrThrow({ where: { slug } });
        extraPosts.push(...Array.from({ length: 99 }, () => randomUUID()));
        await db.community_post.createMany({
          data: extraPosts.map((id) => ({
            id,
            community_id: community.id,
            author_id: professionalId,
            title: "QA portfolio",
            content: "QA",
            media_type: "video",
            media_url: original.mediaUrl,
          })),
        });
        const portfolio = [rows[1]];
        let afterId: string | undefined;
        do {
          const page = await catalog.page({
            professionalId,
            kind: "original",
            communitySlug: slug,
            afterId,
          });
          portfolio.push(...page.candidates.map((row) => ({ ...row, key: feedCandidateKey(row) })));
          afterId = page.nextAfterId ?? undefined;
        } while (afterId);
        assert.equal(portfolio.length, 101);
        const videoKeys = portfolio.map(exposureVideoKey);
        const result = await store.read({ professionalId, contextKey, videoKeys, from, until });
        assert.equal(result!.videos.size, 101);
        assert.equal(result!.reference.conversion.conversions, 0);
        const ordered = await ranking.rank(portfolio.toReversed(), context);
        assert.equal(ordered.length, 101);
        assert.equal(new Set(ordered).size, 101);
        assert.equal(ordered[0], rows[1].key);
        await assert.rejects(ranking.rank([rows[0], rows[0]], context));
        await assert.rejects(ranking.rank([rows[0], { ...rows[0], key: randomUUID() }], context));
        await assert.rejects(ranking.rank(rows, { ...context, from: until }));
        assert.deepEqual(await ranking.rank([], context), []);
      },
    );
  } finally {
    await db.distribution_video_memory.deleteMany({
      where: { activation_id: activationId, visitor_key: `v:${memoryVisitor}` },
    });
    await db.distribution_learning_boundary.deleteMany({
      where: { visitor_key: `v:${memoryVisitor}` },
    });
    await db.visitor_session.deleteMany({ where: { visitor_id: memoryVisitor } });
    await db.community_post.deleteMany({ where: { id: { in: extraPosts } } });
    await db.distribution_contact_result.deleteMany({
      where: { source_contact_id: { in: contacts } },
    });
    await db.contact_request.deleteMany({ where: { id: { in: contacts } } });
    await db.distribution_video_exposure.deleteMany({ where: { id: { in: exposures } } });
  }
}
