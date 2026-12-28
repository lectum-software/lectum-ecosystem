import type { PrismaClient } from "@/external/generated/prisma/client";
import { DistributionContactResults } from "./contact-results-repository";
import { ContactedProfessionalsRepository } from "./contacted-professionals-repository";
import { DistributionExplorationBudgets } from "./exploration-budget-repository";
import { type ExposureSurface, exposureContextKey } from "./exposure-context";
import { exposureVideoKey } from "./exposure-video-identity";
import { DistributionFeedBatch, type RankedCandidate } from "./feed-batch-service";
import { DistributionFeedCandidatesRepository } from "./feed-candidates-repository";
import { DistributionPerformanceEvidence } from "./performance-evidence-repository";
import { DistributionThemeMemory } from "./theme-memory-repository";
import { hasConsolidatedEvidence } from "./video-evidence-policy";
import { DistributionVideoMemory } from "./video-memory-repository";
import { rankVideosByPerformance } from "./video-ranking-policy";

export type FeedRankingContext = { surface: ExposureSurface; from: Date; until: Date };

export class DistributionFeedConversionRanking {
  constructor(private readonly evidence: DistributionPerformanceEvidence) {}

  async rank(candidates: readonly RankedCandidate[], context: FeedRankingContext) {
    return (await this.evaluate(candidates, context)).keys;
  }

  async evaluate(candidates: readonly RankedCandidate[], context: FeedRankingContext) {
    if (
      !["home", "community", "reels-home", "reels-community", "post"].includes(context.surface) ||
      !Number.isFinite(context.from.getTime()) ||
      !Number.isFinite(context.until.getTime()) ||
      context.from >= context.until
    )
      throw new Error("Invalid feed ranking context");
    const groups = new Map<string, { contextKey: string; rows: RankedCandidate[] }>();
    const candidateGroups = new Map<string, string>();
    for (const candidate of candidates) {
      if (!candidate.key || candidateGroups.has(candidate.key))
        throw new Error("Invalid feed ranking candidates");
      const contextKey = exposureContextKey(context.surface, candidate.communitySlug);
      const groupKey = JSON.stringify([candidate.professionalId, contextKey]);
      const group = groups.get(groupKey) ?? { contextKey, rows: [] };
      group.rows.push(candidate);
      groups.set(groupKey, group);
      candidateGroups.set(candidate.key, groupKey);
    }
    const rankings = new Map<string, { keys: string[]; cursor: number }>();
    const consolidatedVideoIds = new Set<string>();
    for (const [groupKey, { contextKey, rows }] of groups) {
      const mediaKeys = rows.map(exposureVideoKey);
      if (new Set(mediaKeys).size !== mediaKeys.length)
        throw new Error("Duplicate feed media identity");
      const cohort = await this.evidence.read({
        professionalId: rows[0].professionalId,
        contextKey,
        videoKeys: mediaKeys,
        from: context.from,
        until: context.until,
      });
      const keys = cohort
        ? rankVideosByPerformance(
            rows.map((row, index) => ({
              videoId: row.key,
              ...cohort.videos.get(mediaKeys[index])!,
            })),
            cohort.reference,
          )
        : rows.map((row) => row.key);
      if (cohort)
        for (const [index, row] of rows.entries()) {
          if (hasConsolidatedEvidence(cohort.videos.get(mediaKeys[index])!.qualifiedOpportunities))
            consolidatedVideoIds.add(row.key);
        }
      rankings.set(groupKey, { keys, cursor: 0 });
    }
    // Preserve theme/author slots: incomparable contexts never compete by raw CTR.
    const keys = candidates.map((candidate) => {
      const group = rankings.get(candidateGroups.get(candidate.key)!)!;
      return group.keys[group.cursor++];
    });
    return { keys, consolidatedVideoIds };
  }
}

// Internal composition only. Conversion stays primary; auxiliary observations
// share its denominator. This factory does not enable the public adaptive feed.
export function createConversionRankedFeedBatch(
  db: PrismaClient,
  context: FeedRankingContext,
  activationId = "global-v1",
) {
  const ranker = new DistributionFeedConversionRanking(
    new DistributionPerformanceEvidence(db, activationId),
  );
  const snapshot = { ...context, from: new Date(context.from), until: new Date(context.until) };
  return new DistributionFeedBatch(
    new DistributionContactResults(db, activationId),
    new DistributionFeedCandidatesRepository(db),
    new ContactedProfessionalsRepository(db, activationId),
    (candidates) => ranker.evaluate(candidates, snapshot),
    new DistributionVideoMemory(db, activationId),
    new DistributionExplorationBudgets(db, activationId),
    context.surface === "home" || context.surface === "reels-home"
      ? new DistributionThemeMemory(db, activationId)
      : undefined,
  );
}
