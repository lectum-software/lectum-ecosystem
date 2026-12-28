export const RESULTS_PER_ROUND = 3;
export const INITIAL_PRIORITY_RESULTS = 5;

// Input is a trusted server projection, never an unvalidated browser event.
export type ConfirmedContact = {
  eventId: string;
  professionalId: string;
  canonicalVisitorId: string | null;
  occurredAt: number;
  confirmed: boolean;
  measurementAllowed: boolean;
  selfContact: boolean;
};

export type ProfessionalResults = {
  uniqueResults: number;
  completedRounds: number;
  resultsInRound: number;
  hasInitialPriority: boolean;
  lastRoundCompletedAt: number | null;
};

export function summarizeResults(instants: readonly number[]): ProfessionalResults {
  const sorted = [...instants].sort((left, right) => left - right);
  if (sorted.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error("invalid_result_timestamp");
  }
  const completedRounds = Math.floor(sorted.length / RESULTS_PER_ROUND);
  return {
    uniqueResults: sorted.length,
    completedRounds,
    resultsInRound: sorted.length % RESULTS_PER_ROUND,
    hasInitialPriority: sorted.length < INITIAL_PRIORITY_RESULTS,
    lastRoundCompletedAt:
      completedRounds > 0 ? sorted[completedRounds * RESULTS_PER_ROUND - 1] : null,
  };
}

/**
 * Rebuild from the complete permitted history since activation, not a rolling window.
 * Activation must be persisted once, never derived from process startup or deployment.
 * Identity reconciliation, durable uniqueness and concurrent writes belong to
 * the repository; this pure projection is not a persistence/locking mechanism.
 */
export function projectContactResults(
  contacts: readonly ConfirmedContact[],
  activatedAt: number | null,
): Map<string, ProfessionalResults> {
  if (activatedAt === null) return new Map();
  if (!Number.isSafeInteger(activatedAt) || activatedAt < 0) {
    throw new Error("invalid_distribution_activation");
  }
  const byProfessional = new Map<string, Map<string, number>>();
  const events = new Set<string>();
  const sorted = contacts
    .filter(
      (contact) =>
        contact.confirmed &&
        contact.measurementAllowed &&
        !contact.selfContact &&
        contact.canonicalVisitorId?.trim() &&
        contact.professionalId.trim() &&
        contact.eventId.trim() &&
        Number.isFinite(contact.occurredAt) &&
        contact.occurredAt >= 0,
    )
    .toSorted(
      (left, right) =>
        left.occurredAt - right.occurredAt ||
        left.eventId.localeCompare(right.eventId) ||
        left.professionalId.localeCompare(right.professionalId),
    );
  for (const contact of sorted) {
    if (events.has(contact.eventId)) continue;
    events.add(contact.eventId);
    // Keep old event IDs deduplicated without importing their results.
    if (contact.occurredAt < activatedAt) continue;
    const visitors = byProfessional.get(contact.professionalId) ?? new Map<string, number>();
    const visitorId = contact.canonicalVisitorId;
    if (!visitorId || visitors.has(visitorId)) continue;
    visitors.set(visitorId, contact.occurredAt);
    byProfessional.set(contact.professionalId, visitors);
  }
  return new Map(
    [...byProfessional].map(([id, visitors]) => [id, summarizeResults([...visitors.values()])]),
  );
}
