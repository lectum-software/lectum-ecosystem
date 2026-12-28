import { type DistributionProfessional, selectNextBatch } from "./batch-policy";
import { feedCandidateKey } from "./feed-batch-service";
import type { FeedVideoCandidate } from "./feed-candidates-repository";

// Delivery order only: these sets describe this response, never visitor history.
export function orderContextualFeed(
  candidates: readonly FeedVideoCandidate[],
  queue: readonly string[],
  initialPriorityIds: ReadonlySet<string>,
  preferredCommunitySlugs: readonly string[] = [],
) {
  const byKey = new Map(candidates.map((candidate) => [feedCandidateKey(candidate), candidate]));
  const professionals: DistributionProfessional[] = queue.map((id) => ({
    id,
    eligible: true,
    initialPriority: initialPriorityIds.has(id),
    videos: candidates
      .filter((candidate) => candidate.professionalId === id)
      .map((candidate) => ({
        id: feedCandidateKey(candidate),
        postId: candidate.postId,
        kind: candidate.kind,
        communitySlug: candidate.communitySlug,
        available: true,
        relevant: true,
      })),
  }));
  const excluded = new Set<string>();
  const deliveredPosts = new Set<string>();
  const result: FeedVideoCandidate[] = [];
  while (excluded.size < byKey.size) {
    const batch = selectNextBatch({
      professionals,
      previous: [],
      seenVideoIds: excluded,
      skippedVideoIds: new Set(),
      hiddenProfessionalIds: new Set(),
      contactedProfessionalIds: new Set(),
      recentPostIds: [],
      preferredCommunitySlugs,
    });
    if (batch.status !== "ready" || !batch.members.length) break;
    for (const member of batch.members) {
      const candidate = byKey.get(member.videoId)!;
      if (!deliveredPosts.has(candidate.postId)) {
        result.push(candidate);
        deliveredPosts.add(candidate.postId);
      }
    }
    // The paginated post API emits a post once, with its queue-selected video.
    for (const [key, candidate] of byKey) {
      if (deliveredPosts.has(candidate.postId)) excluded.add(key);
    }
  }
  return result;
}
