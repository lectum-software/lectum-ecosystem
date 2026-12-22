import assert from "node:assert/strict";
import { test } from "node:test";
import { DistributionFeedBatch, feedCandidateKey } from "./feed-batch-service";
import type { FeedCandidatePageInput, FeedVideoCandidate } from "./feed-candidates-repository";
import { summarizeResults } from "./result-policy";

const candidate = (
  professionalId: string,
  n: number,
  kind: "original" | "response" = "response",
): FeedVideoCandidate => ({
  professionalId,
  postId: `${professionalId}-post-${n}`,
  replyId: kind === "response" ? `${professionalId}-reply-${n}` : null,
  mediaId: null,
  mediaUrl: `qa-${professionalId}-${n}`,
  communitySlug: "theme",
  kind,
});
const viewer = { userId: "visitor", visitorKey: null, measurementAllowed: true };
const input = () => ({
  professionalIds: ["a", "b", "c", "d", "e", "f"],
  communitySlug: "theme",
  previous: [],
  seenVideoIds: new Set<string>(),
  skippedVideoIds: new Set<string>(),
  hiddenProfessionalIds: new Set<string>(),
  recentPostIds: [] as string[],
  launchSlots: 0,
});
function fixture(learned = false) {
  const state = { permitted: true, contacted: new Set<string>(), disabled: false, themeReads: 0 };
  const pages: FeedCandidatePageInput[] = [];
  const service = new DistributionFeedBatch(
    {
      queue: async () =>
        state.disabled
          ? null
          : {
              professionalIds: ["b", "a", "c", "d", "e", "f"],
              results: new Map(
                ["a", "b", "c", "d", "e", "f"].map((id) => [id, summarizeResults([1, 2, 3, 4, 5])]),
              ),
            },
    },
    {
      page: async (request) => {
        pages.push(request);
        if (request.kind === "original")
          return {
            candidates: [
              {
                ...candidate(request.professionalId, 0, "original"),
                communitySlug:
                  learned && request.professionalId === "f" && !request.communitySlug
                    ? "learned"
                    : "theme",
              },
            ],
            nextAfterId: null,
          };
        if (!request.afterId) return { candidates: [], nextAfterId: "next" };
        return {
          candidates: [candidate(request.professionalId, 1), candidate(request.professionalId, 2)],
          nextAfterId: null,
        };
      },
    },
    {
      list: async () => ({
        permitted: state.permitted,
        professionalIds: state.permitted ? state.contacted : new Set(),
      }),
    },
    async (candidates) => candidates.toReversed().map(({ key }) => key),
    undefined,
    undefined,
    learned
      ? {
          read: async () => {
            state.themeReads += 1;
            return ["learned"];
          },
        }
      : undefined,
  );
  return { state, pages, service };
}

test("home uses server-learned themes; an explicit community never reads or expands them", async () => {
  const { service, state } = fixture(true);
  const home = await service.next(viewer, {
    ...input(),
    communitySlug: undefined,
    preferredCommunitySlugs: ["theme"],
  });
  assert.equal(home.members[0]?.professionalId, "f");
  assert.equal(home.members[0]?.candidate.communitySlug, "learned");
  assert.equal(state.themeReads, 1);
  const community = await service.next(viewer, input());
  assert.equal(state.themeReads, 1);
  assert.ok(community.members.every((member) => member.candidate.communitySlug === "theme"));
});

test("queue controls professionals while ranker controls only their own videos", async () => {
  const { service, pages } = fixture();
  const result = await service.next(viewer, input());
  assert.equal(result.status, "ready");
  assert.deepEqual(
    result.members.map((member) => member.professionalId),
    ["b", "a", "c", "d", "e"],
  );
  assert.ok(
    result.members.every(
      (member) => member.videoId === feedCandidateKey(candidate(member.professionalId, 2)),
    ),
  );
  assert.equal(pages.length, 18, "both sources and empty continuation pages are loaded");
  if (result.status === "ready")
    assert.ok(result.members.every((member) => member.candidate.replyId?.endsWith("-2")));
});

test("return from WhatsApp preserves the other interests and skips consumed videos", async () => {
  const { service, state } = fixture();
  state.contacted.add("a");
  const request = {
    ...input(),
    previous: ["a", "c"].map((professionalId) => ({
      professionalId,
      interestedBatches: 0,
      weakBatches: 0,
      signal: "interested" as const,
    })),
    seenVideoIds: new Set([feedCandidateKey(candidate("c", 2))]),
  };
  const before = structuredClone(request);
  const result = await service.next(viewer, request);
  assert.equal(result.status, "ready");
  assert.deepEqual(
    result.members.map((member) => member.professionalId),
    ["c", "b", "d", "e", "f"],
  );
  assert.equal(result.members[0].reason, "continuation");
  assert.equal(result.members[0].videoId, feedCandidateKey(candidate("c", 1)));
  assert.deepEqual(await service.next(viewer, request), result);
  assert.deepEqual(request, before);
  state.permitted = false;
  const denied = await service.next(viewer, request);
  assert.deepEqual(
    denied.members.map((member) => member.professionalId),
    ["b", "a", "c", "d", "e"],
  );
  assert.ok(denied.members.every((member) => member.reason !== "continuation"));
});

test("hidden professionals are not loaded and missing observations remain pending", async () => {
  const { service, pages } = fixture();
  const request = {
    ...input(),
    hiddenProfessionalIds: new Set(["a"]),
    previous: [
      { professionalId: "c", interestedBatches: 0, weakBatches: 0, signal: "pending" as const },
    ],
  };
  assert.deepEqual(await service.next(viewer, request), { status: "pending", members: [] });
  assert.ok(pages.every((page) => page.professionalId !== "a"));
});

test("missing activation never loads catalog or invents a queue", async () => {
  const { service, pages, state } = fixture();
  state.disabled = true;
  assert.deepEqual(await service.next(viewer, input()), { status: "disabled", members: [] });
  assert.equal(pages.length, 0);
});

test("ranker cannot inject, duplicate or omit a video", async () => {
  for (const invalid of [
    [],
    ["unknown"],
    [feedCandidateKey(candidate("a", 1)), feedCandidateKey(candidate("a", 1))],
  ]) {
    const service = new DistributionFeedBatch(
      { queue: async () => ({ professionalIds: ["a"], results: new Map() }) },
      {
        page: async ({ kind }) => ({
          candidates: kind === "response" ? [candidate("a", 1), candidate("a", 2)] : [],
          nextAfterId: null,
        }),
      },
      { list: async () => ({ permitted: true, professionalIds: new Set() }) },
      async () => invalid,
    );
    await assert.rejects(() => service.next(viewer, input()), /invalid_feed_video_ranking/);
  }
});

test("catalog context mismatch and repeated cursors fail explicitly", async () => {
  for (const mode of ["owner", "theme", "kind", "cursor"]) {
    const service = new DistributionFeedBatch(
      { queue: async () => ({ professionalIds: ["a"], results: new Map() }) },
      {
        page: async ({ kind }) => {
          const item = candidate(mode === "owner" ? "other" : "a", 1, kind);
          if (mode === "theme") item.communitySlug = "other";
          if (mode === "kind") item.kind = kind === "original" ? "response" : "original";
          return { candidates: [item], nextAfterId: mode === "cursor" ? "same" : null };
        },
      },
      { list: async () => ({ permitted: true, professionalIds: new Set() }) },
      async (rows) => rows.map(({ key }) => key),
    );
    await assert.rejects(() => service.next(viewer, input()), /invalid_feed_candidate_/);
  }
});

test("identities distinguish original media and replies without exposing their URLs", () => {
  const original = candidate("a", 1, "original");
  assert.notEqual(feedCandidateKey(original), feedCandidateKey({ ...original, mediaId: "second" }));
  assert.notEqual(feedCandidateKey(original), feedCandidateKey(candidate("a", 1)));
  assert.equal(
    feedCandidateKey(original),
    feedCandidateKey({ ...original, mediaUrl: "renewed-playback" }),
  );
  assert.ok(!feedCandidateKey(original).includes(original.mediaUrl));
});
