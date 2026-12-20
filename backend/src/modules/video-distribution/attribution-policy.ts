import type { ConfirmedContact } from "./result-policy";

export const PROFILE_ATTRIBUTION_WINDOW_MS = 24 * 60 * 60 * 1_000;

// Server-admitted navigation from a video owned by this professional.
// Direct profile visits are not video entries and do not extend this window.
export type VideoProfileEntry = {
  eventId: string;
  professionalId: string;
  canonicalVisitorId: string;
  videoId: string;
  occurredAt: number;
  measurementAllowed: boolean;
};

const validTime = (time: number) => Number.isSafeInteger(time) && time >= 0;

// Attribution never decides whether the professional earns a unique result.
// That remains the responsibility of the global result ledger.
export function attributeProfileContact(
  contact: ConfirmedContact,
  entries: readonly VideoProfileEntry[],
): { videoId: string; profileEntryId: string } | null {
  if (
    !contact.confirmed ||
    !contact.measurementAllowed ||
    contact.selfContact ||
    !contact.canonicalVisitorId ||
    !contact.professionalId ||
    !validTime(contact.occurredAt)
  )
    return null;

  const entry = entries
    .filter(
      (candidate) =>
        candidate.measurementAllowed &&
        candidate.eventId &&
        candidate.videoId &&
        candidate.professionalId === contact.professionalId &&
        candidate.canonicalVisitorId === contact.canonicalVisitorId &&
        validTime(candidate.occurredAt) &&
        candidate.occurredAt <= contact.occurredAt &&
        contact.occurredAt - candidate.occurredAt <= PROFILE_ATTRIBUTION_WINDOW_MS,
    )
    .toSorted((a, b) => b.occurredAt - a.occurredAt || a.eventId.localeCompare(b.eventId))[0];
  return entry ? { videoId: entry.videoId, profileEntryId: entry.eventId } : null;
}
