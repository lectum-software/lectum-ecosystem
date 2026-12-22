import assert from "node:assert/strict";
import { test } from "node:test";
import { videoAssetPlaybackReference } from "@/infra/video-stream/reference";
import { DistributionFeedBatch, feedCandidateKey } from "./feed-batch-service";
import type { FeedVideoCandidate } from "./feed-candidates-repository";

const ids = ["a", "b", "c", "d", "e"];
const candidate = (id: string, n: number): FeedVideoCandidate => ({
  professionalId: id,
  postId: `${id}-${n}`,
  replyId: null,
  mediaId: null,
  mediaUrl: videoAssetPlaybackReference(`qa-media-${id}-${n}`),
  communitySlug: "theme",
  kind: "original",
});
const viewer = { userId: null, visitorKey: "visitor", measurementAllowed: true };
const input = () => ({
  professionalIds: ids,
  previous: [],
  seenVideoIds: new Set<string>(),
  skippedVideoIds: new Set<string>(),
  hiddenProfessionalIds: new Set<string>(),
  recentPostIds: [],
  launchSlots: 0,
});
function fixture(consolidated = true) {
  const memory = { seen: new Set<string>(), skipped: new Set<string>() };
  let budgetReads = 0;
  const service = new DistributionFeedBatch(
    { queue: async () => ({ professionalIds: ids, results: new Map() }) },
    {
      page: async ({ professionalId, kind }) => ({
        candidates:
          kind === "original" ? [candidate(professionalId, 1), candidate(professionalId, 2)] : [],
        nextAfterId: null,
      }),
    },
    {
      list: async (actor) => ({ permitted: actor.measurementAllowed, professionalIds: new Set() }),
    },
    async (rows) => ({
      keys: rows.map((row) => row.key),
      consolidatedVideoIds: new Set(consolidated ? [rows[1].key] : []),
    }),
    {
      read: async () => ({
        permitted: true,
        seenVideoKeys: memory.seen,
        skippedVideoKeys: memory.skipped,
        recentVideoKeys: new Set(),
      }),
    },
    {
      read: async (professionals) => {
        budgetReads++;
        return new Map(
          professionals.map((id) => [id, { previousSelections: 4, previousExplorations: 0 }]),
        );
      },
    },
  );
  return { service, memory, reads: () => budgetReads };
}

test("first three actual slots are protected and only eligible later slots explore", async () => {
  const { service } = fixture();
  const result = await service.next(viewer, input());
  assert.equal(result.status, "ready");
  if (result.status !== "ready") return;
  assert.deepEqual(
    result.members.map((member) => member.candidate.postId),
    ["a-2", "b-2", "c-2", "d-1", "e-1"],
  );
  assert.deepEqual(
    result.explorationChoices?.map((choice) => choice.pool),
    ["consolidated", "consolidated", "consolidated", "exploration", "exploration"],
  );
  const next = await service.next(viewer, {
    ...input(),
    feedPositionOffset: 5,
    skippedVideoIds: new Set([feedCandidateKey(candidate("a", 1))]),
  });
  assert.equal(next.status, "ready");
  if (next.status === "ready") {
    assert.equal(next.members[0].candidate.postId, "a-2");
    assert.equal(next.explorationChoices?.[0].pool, "consolidated");
    assert.equal(next.explorationChoices?.[0].hasUntestedVideo, false);
  }
});

test("cold start and no remaining consolidated video cannot manufacture exploration credit", async () => {
  const { service } = fixture(false);
  const result = await service.next(viewer, input());
  assert.equal(result.status, "ready");
  if (result.status === "ready")
    assert.ok(result.explorationChoices?.every((choice) => choice.pool === "cold-start"));
  const proven = fixture();
  const exhausted = await proven.service.next(viewer, {
    ...input(),
    feedPositionOffset: 5,
    seenVideoIds: new Set(ids.map((id) => feedCandidateKey(candidate(id, 2)))),
  });
  assert.equal(exhausted.status, "ready");
  if (exhausted.status === "ready")
    assert.ok(exhausted.explorationChoices?.every((choice) => choice.pool === "cold-start"));
});

test("permission refusal does not read or attach exploration budgets", async () => {
  const { service, reads } = fixture();
  const result = await service.next({ ...viewer, measurementAllowed: false }, input());
  assert.equal(result.status, "ready");
  if (result.status === "ready") assert.equal(result.explorationChoices, undefined);
  assert.equal(reads(), 0);
});
