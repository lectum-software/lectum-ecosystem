import type { BatchInput, BatchMember, DistributionProfessional } from "./batch-policy";
import { DistributionBatchResume } from "./batch-resume-service";
import type { DistributionContactResults } from "./contact-results-repository";
import type {
  ContactedProfessionalsRepository,
  DistributionViewer,
} from "./contacted-professionals-repository";
import type {
  DistributionExplorationBudgets,
  ExplorationChoice,
} from "./exploration-budget-repository";
import { chooseVideoPool } from "./exploration-policy";
import { exposureVideoKey } from "./exposure-video-identity";
import type {
  DistributionFeedCandidatesRepository,
  FeedCandidate,
  FeedVideoCandidate,
} from "./feed-candidates-repository";
import type { DistributionThemeMemory } from "./theme-memory-repository";
import type { DistributionVideoMemory } from "./video-memory-repository";

export const feedCandidateKey = (candidate: FeedCandidate) =>
  candidate.kind === "presentation"
    ? JSON.stringify([candidate.kind, candidate.profileId])
    : JSON.stringify([candidate.kind, candidate.postId, candidate.replyId, candidate.mediaId]);

export type FeedBatchInput = Omit<
  BatchInput,
  "professionals" | "contactedProfessionalIds" | "selectVideo" | "learnedCommunitySlugs"
> & {
  // Trusted server candidate IDs, never accepted directly from a public request.
  professionalIds: readonly string[];
  communitySlug?: string;
  // Persisted server boundary, never a browser-supplied timestamp.
  flowStartedAt?: Date;
  feedPositionOffset?: number;
  // Internal capability; public consumers must negotiate support before enabling.
  allowPresentations?: boolean;
};

export type RankedCandidate = Readonly<FeedVideoCandidate> & { readonly key: string };
type RankVideos = (candidates: readonly RankedCandidate[]) => Promise<
  | readonly string[]
  | {
      keys: readonly string[];
      consolidatedVideoIds: ReadonlySet<string>;
    }
>;

export type FeedBatchSelection =
  | { status: "disabled" | "pending"; members: [] }
  | {
      status: "ready";
      members: (BatchMember & { candidate: FeedCandidate })[];
      explorationChoices?: ExplorationChoice[];
    };

/** Internal composition only. The ranker must use trusted evidence and exploration
 * budgets; this service must not invent scores from the post's engagement.
 */
export class DistributionFeedBatch {
  private readonly resume: DistributionBatchResume;

  constructor(
    private readonly queue: Pick<DistributionContactResults, "queue">,
    private readonly catalog: Pick<DistributionFeedCandidatesRepository, "page"> &
      Partial<Pick<DistributionFeedCandidatesRepository, "presentation">>,
    contacts: Pick<ContactedProfessionalsRepository, "list">,
    private readonly rankVideos: RankVideos,
    private readonly memory?: Pick<DistributionVideoMemory, "read">,
    private readonly exploration?: Pick<DistributionExplorationBudgets, "read">,
    private readonly learnedThemes?: Pick<DistributionThemeMemory, "read">,
  ) {
    this.resume = new DistributionBatchResume(contacts);
  }

  async next(viewer: DistributionViewer, input: FeedBatchInput): Promise<FeedBatchSelection> {
    const positionOffset = input.feedPositionOffset ?? 0;
    if (
      !Number.isSafeInteger(positionOffset) ||
      positionOffset < 0 ||
      positionOffset > Number.MAX_SAFE_INTEGER - 5
    )
      throw new Error("Invalid feed position");
    const eligibleIds = new Set(input.professionalIds);
    const snapshot = await this.queue.queue(eligibleIds);
    if (!snapshot) return { status: "disabled", members: [] };
    const professionals: DistributionProfessional[] = [];
    const byKey = new Map<string, FeedCandidate>();
    const loaded = new Set<string>();
    const consolidated = new Set<string>();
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
      const ranked = await this.rankVideos(
        Object.freeze([...local].map(([key, candidate]) => Object.freeze({ ...candidate, key }))),
      );
      const ranking = "consolidatedVideoIds" in ranked ? ranked.keys : ranked;
      if ("consolidatedVideoIds" in ranked) {
        for (const key of ranked.consolidatedVideoIds) {
          if (!local.has(key)) throw new Error("Invalid consolidated video");
          consolidated.add(key);
        }
      }
      // A scorer can reorder only: it cannot inject another author, post or URL,
      // duplicate a video, or silently truncate the professional's catalog.
      if (
        ranking.length !== local.size ||
        new Set(ranking).size !== local.size ||
        ranking.some((key) => !local.has(key))
      )
        throw new Error("invalid_feed_video_ranking");
      for (const [key, candidate] of local) byKey.set(key, candidate);
      const presentation =
        input.allowPresentations &&
        input.previous.some((member) => member.professionalId === professionalId)
          ? await this.catalog.presentation?.(professionalId)
          : null;
      if (presentation) {
        if (presentation.professionalId !== professionalId)
          throw new Error("Invalid presentation owner");
        byKey.set(feedCandidateKey(presentation), presentation);
      }
      professionals.push({
        id: professionalId,
        eligible: true,
        initialPriority: snapshot.results.get(professionalId)?.hasInitialPriority ?? true,
        videos: [
          ...ranking.map((key) => {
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
          ...(presentation
            ? [
                {
                  id: feedCandidateKey(presentation),
                  postId: null,
                  kind: "presentation" as const,
                  available: true,
                  relevant: true,
                  communitySlug: "",
                },
              ]
            : []),
        ],
      });
    }
    const seenVideoIds = new Set(input.seenVideoIds);
    if (this.memory && viewer.measurementAllowed) {
      const identities = new Map(
        [...byKey].map(([key, candidate]) => [key, exposureVideoKey(candidate)]),
      );
      const keys = [...new Set(identities.values())];
      const seen = new Set<string>();
      const skipped = new Set<string>();
      const recent = new Set<string>();
      for (let offset = 0; offset < keys.length; offset += 10000) {
        const history = await this.memory.read(
          viewer,
          keys.slice(offset, offset + 10000),
          input.flowStartedAt,
        );
        if (!history.permitted) return { status: "disabled", members: [] };
        for (const key of history.seenVideoKeys) seen.add(key);
        for (const key of history.skippedVideoKeys) skipped.add(key);
        for (const key of history.recentVideoKeys) recent.add(key);
      }
      for (const [key, identity] of identities) if (recent.has(identity)) seenVideoIds.add(key);
      for (const professional of professionals)
        professional.videos = professional.videos.map((video) => ({
          ...video,
          history: seen.has(identities.get(video.id)!)
            ? "seen"
            : skipped.has(identities.get(video.id)!)
              ? "skipped"
              : "unseen",
        }));
    }
    const budgets =
      this.exploration && viewer.measurementAllowed
        ? await this.exploration.read(professionals.map((professional) => professional.id))
        : null;
    const choices = new Map<string, ExplorationChoice>();
    const result = await this.resume.next(viewer, {
      ...input,
      learnedCommunitySlugs:
        !input.communitySlug && this.learnedThemes ? await this.learnedThemes.read(viewer) : [],
      seenVideoIds,
      professionals,
      selectVideo: budgets
        ? (professionalId, videos, slot) => {
            // Keep the strongest contextual group before considering exploration.
            const contextual = videos.filter(
              (video) => video.communitySlug === videos[0].communitySlug,
            );
            const proven = contextual.filter((video) => consolidated.has(video.id));
            const fresh = contextual.filter((video) => !consolidated.has(video.id));
            const budget = {
              ...budgets.get(professionalId)!,
              feedPosition: positionOffset + slot,
              hasConsolidatedVideo: proven.length > 0,
              hasUntestedVideo: fresh.length > 0,
            };
            const pool = chooseVideoPool(budget);
            const video = (pool === "consolidated" ? proven : fresh)[0];
            choices.set(professionalId, { ...budget, pool, professionalId, videoId: video.id });
            return video.id;
          }
        : undefined,
    });
    if (result.status === "pending") return result;
    return {
      status: "ready",
      ...(budgets && result.members.length
        ? {
            explorationChoices: result.members
              .filter((member) => member.kind !== "presentation")
              .map((member) => choices.get(member.professionalId)!),
          }
        : {}),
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
