import type { VideoProfileEntry } from "./attribution-policy";

export type VideoObservation = {
  professionalId: string;
  canonicalVisitorId: string;
  videoId: string;
  startedAt: number;
  endedAt: number;
};

// Interest belongs to this observation, not to every batch in the 24h
// conversion window. Retention and other signals are evaluated separately.
export function profileVisitInterest(
  observation: VideoObservation,
  entries: readonly VideoProfileEntry[],
): boolean {
  if (
    !observation.professionalId ||
    !observation.canonicalVisitorId ||
    !observation.videoId ||
    !Number.isSafeInteger(observation.startedAt) ||
    !Number.isSafeInteger(observation.endedAt) ||
    observation.startedAt < 0 ||
    observation.endedAt < observation.startedAt
  )
    return false;
  return entries.some(
    (entry) =>
      entry.measurementAllowed &&
      Boolean(entry.eventId) &&
      entry.professionalId === observation.professionalId &&
      entry.canonicalVisitorId === observation.canonicalVisitorId &&
      entry.videoId === observation.videoId &&
      Number.isSafeInteger(entry.occurredAt) &&
      entry.occurredAt >= observation.startedAt &&
      entry.occurredAt <= observation.endedAt,
  );
}
