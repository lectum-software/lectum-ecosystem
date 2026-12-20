export type ExplorationBudget = {
  feedPosition: number;
  previousOpportunities: number;
  previousExplorations: number;
  hasConsolidatedVideo: boolean;
  hasUntestedVideo: boolean;
};

/** Counts belong to this professional, after the protected opening positions.
 * The caller must filter availability/context first and reserve slots atomically.
 * Cold-start fallback is not an exploration grant or an extra queue opportunity.
 */
export function chooseVideoPool(budget: ExplorationBudget) {
  const { feedPosition, previousOpportunities, previousExplorations } = budget;
  if (
    !Number.isSafeInteger(feedPosition) ||
    feedPosition < 1 ||
    !Number.isSafeInteger(previousOpportunities) ||
    previousOpportunities < 0 ||
    !Number.isSafeInteger(previousExplorations) ||
    previousExplorations < 0 ||
    previousExplorations > previousOpportunities
  )
    throw new Error("Invalid exploration budget");

  if (!budget.hasConsolidatedVideo) return budget.hasUntestedVideo ? "cold-start" : "unavailable";
  if (feedPosition <= 3 || !budget.hasUntestedVideo) return "consolidated";

  const limit = Math.floor((previousOpportunities + 1) / 5);
  return previousExplorations < limit ? "exploration" : "consolidated";
}
