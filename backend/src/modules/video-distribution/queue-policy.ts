import type { ProfessionalResults } from "./result-policy";

export type QueuePosition = {
  professionalId: string;
  initialPosition: number;
  enteredAt: number;
  pausedMs?: number;
};

// Persisted positions are never rewritten by context filtering. A temporarily
// ineligible professional retains its place for contexts where it is eligible.
export function orderProfessionalQueue(
  positions: readonly QueuePosition[],
  results: ReadonlyMap<string, ProfessionalResults>,
  eligibleIds: ReadonlySet<string>,
): string[] {
  const ids = new Set<string>();
  const ranks = new Set<number>();
  for (const position of positions) {
    if (
      !position.professionalId.trim() ||
      ids.has(position.professionalId) ||
      !Number.isSafeInteger(position.initialPosition) ||
      position.initialPosition < 0 ||
      ranks.has(position.initialPosition) ||
      !Number.isSafeInteger(position.enteredAt) ||
      position.enteredAt < 0
    )
      throw new Error("invalid_queue_position");
    ids.add(position.professionalId);
    ranks.add(position.initialPosition);
  }
  const turn = (position: QueuePosition) => {
    const completedAt = results.get(position.professionalId)?.lastRoundCompletedAt;
    if (completedAt == null) return position.enteredAt;
    if (!Number.isSafeInteger(completedAt) || completedAt < 0) {
      throw new Error("invalid_queue_completion");
    }
    // Contacts from another surface can precede first eligible enrollment.
    // Keep their result credit, but never backdate the member's queue entry.
    return Math.max(completedAt, position.enteredAt);
  };
  return positions
    .filter((position) => eligibleIds.has(position.professionalId))
    .map((position) => ({
      ...position,
      turnAt: turn(position) + (position.pausedMs ?? 0),
      completed: results.get(position.professionalId)?.lastRoundCompletedAt != null ? 1 : 0,
    }))
    .sort(
      (left, right) =>
        left.turnAt - right.turnAt ||
        left.completed - right.completed ||
        left.initialPosition - right.initialPosition,
    )
    .map((position) => position.professionalId);
}
