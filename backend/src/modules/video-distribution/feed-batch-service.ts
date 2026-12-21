import type { BatchInput, BatchMember, DistributionProfessional } from "./batch-policy";
import { DistributionBatchResume } from "./batch-resume-service";
import type { DistributionContactResults } from "./contact-results-repository";
import type {
  ContactedProfessionalsRepository,
  DistributionViewer,
} from "./contacted-professionals-repository";
import type {
  DistributionFeedCandidatesRepository,
  FeedVideoCandidate,
} from "./feed-candidates-repository";

export const feedCandidateKey = (candidate: FeedVideoCandidate) =>
  JSON.stringify([candidate.kind, candidate.postId, candidate.replyId, candidate.mediaId]);

export type FeedBatchInput = Omit<BatchInput, "professionals" | "contactedProfessionalIds"> & {
  // Trusted server candidate IDs, never accepted directly from a public request.
  professionalIds: readonly string[];
  communitySlug?: string;
};

export type RankedCandidate = Readonly<FeedVideoCandidate> & { readonly key: string };
type RankVideos = (candidates: readonly RankedCandidate[]) => Promise<readonly string[]>;

export type FeedBatchSelection =
  | { status: "disabled" | "pending"; members: [] }
  | { status: "ready"; members: (BatchMember & { candidate: FeedVideoCandidate })[] };

/** Internal composition only. The ranker must use trusted evidence and exploration
 * budgets; this service must not invent scores from the post's engagement.
 */
export class DistributionFeedBatch {
  private readonly resume: DistributionBatchResume;

  constructor(
    private readonly queue: Pick<DistributionContactResults, "queue">,
    private readonly catalog: Pick<DistributionFeedCandidatesRepository, "page">,
    contacts: Pick<ContactedProfessionalsRepository, "list">,
    private readonly rankVideos: RankVideos,
  ) {
    this.resume = new DistributionBatchResume(contacts);
  }

  async next(viewer: DistributionViewer, input: FeedBatchInput): Promise<FeedBatchSelection> {
    const eligibleIds = new Set(input.professionalIds);
    const snapshot = await this.queue.queue(eligibleIds);
    if (!snapshot) return { status: "disabled", members: [] };
    const professionals: DistributionProfessional[] = [];
    const byKey = new Map<string, FeedVideoCandidate>();
    const loaded = new Set<string>();
    for (const professionalId of snapshot.professionalIds) {
      if (!eligibleIds.has(professionalId) || loaded.has(professionalId)) continue;
      loaded.add(professionalId);
      if (input.hiddenProfessionalIds.has(professionalId)) continue;
      const candidates = (await this.loadProfessional(professionalId, input.communitySlug)).filter(
        (candidate) => !input.hiddenCommunitySlugs?.has(candidate.communitySlug),
      );
      if (!candidates.length) continue;
      const local = new Map(
        candidates.map((candidate) => [feedCandidateKey(candidate), candidate]),
      );
      const ranking = await this.rankVideos(
        Object.freeze([...local].map(([key, candidate]) => Object.freeze({ ...candidate, key }))),
      );
      // A scorer can reorder only: it cannot inject another author, post or URL,
      // duplicate a video, or silently truncate the professional's catalog.
      if (
        ranking.length !== local.size ||
        new Set(ranking).size !== local.size ||
        ranking.some((key) => !local.has(key))
      )
        throw new Error("invalid_feed_video_ranking");
      for (const [key, candidate] of local) byKey.set(key, candidate);
      professionals.push({
        id: professionalId,
        eligible: true,
        initialPriority: snapshot.results.get(professionalId)?.hasInitialPriority ?? true,
        videos: ranking.map((key) => {
          const candidate = local.get(key)!;
          return {
            id: key,
            postId: candidate.postId,
            kind: candidate.kind,
            available: true,
            relevant: true,
            communitySlug: candidate.communitySlug,
          };
        }),
      });
    }
    const result = await this.resume.next(viewer, { ...input, professionals });
    if (result.status === "pending") return result;
    return {
      status: "ready",
      members: result.members.map((member) => ({
        ...member,
        candidate: byKey.get(member.videoId)!,
      })),
    };
  }

  private async loadProfessional(professionalId: string, communitySlug?: string) {
    const candidates: FeedVideoCandidate[] = [];
    for (const kind of ["original", "response"] as const) {
      let afterId: string | undefined;
      const cursors = new Set<string>();
      do {
        const page = await this.catalog.page({ professionalId, communitySlug, kind, afterId });
        for (const candidate of page.candidates) {
          if (
            candidate.professionalId !== professionalId ||
            candidate.kind !== kind ||
            (communitySlug && candidate.communitySlug !== communitySlug)
          )
            throw new Error("invalid_feed_candidate_context");
          candidates.push(candidate);
        }
        if (page.nextAfterId && cursors.has(page.nextAfterId))
          throw new Error("invalid_feed_candidate_cursor");
        if (page.nextAfterId) cursors.add(page.nextAfterId);
        afterId = page.nextAfterId ?? undefined;
      } while (afterId);
    }
    return candidates;
  }
}
