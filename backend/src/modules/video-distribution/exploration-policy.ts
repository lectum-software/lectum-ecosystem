export type ExplorationBudget = {
  feedPosition: number;
  previousSelections: number;
  previousExplorations: number;
  hasConsolidatedVideo: boolean;
  hasUntestedVideo: boolean;
};

/** Committed selections belong to this professional, after the protected opening positions.
 * The caller must filter availability/context first and reserve slots atomically.
 * Cold-start fallback is not an exploration grant or an extra queue opportunity.
 */
export function chooseVideoPool(budget: ExplorationBudget) {
  const { feedPosition, previousSelections, previousExplorations } = budget;
  if (
    !Number.isSafeInteger(feedPosition) ||
    feedPosition < 1 ||
    !Number.isSafeInteger(previousSelections) ||
    previousSelections < 0 ||
    previousSelections >= Number.MAX_SAFE_INTEGER - 1 ||
    !Number.isSafeInteger(previousExplorations) ||
    previousExplorations < 0 ||
    previousExplorations > Math.floor(previousSelections / 5)
  )
    throw new Error("Invalid exploration budget");

  if (!budget.hasConsolidatedVideo) return budget.hasUntestedVideo ? "cold-start" : "unavailable";
  if (feedPosition <= 3 || !budget.hasUntestedVideo) return "consolidated";

  const limit = Math.floor((previousSelections + 1) / 5);
  return previousExplorations < limit ? "exploration" : "consolidated";
}
