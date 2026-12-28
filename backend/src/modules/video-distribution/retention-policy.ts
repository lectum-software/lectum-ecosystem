import { type PlaybackInterval, qualifiedExposure } from "./exposure-policy";

export const MIN_INTEREST_PLAYBACK_MS = 15_000;
export const LONG_INTEREST_PLAYBACK_MS = 60_000;
export const INTEREST_WATCHED_FRACTION = 0.5;

// Trusted continuous playback samples, split at seeks and visibility changes.
// Session time measures attention; media ranges measure unique content watched.
export type RetentionInterval = PlaybackInterval & {
  mediaStartMs: number;
  mediaEndMs: number;
};

export function retentionInterest(intervals: readonly RetentionInterval[], durationMs: number) {
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
    throw new Error("invalid_video_duration");
  }
  const valid = intervals.filter(
    (interval) =>
      qualifiedExposure([interval]).effectiveVisiblePlaybackMs > 0 &&
      Number.isSafeInteger(interval.mediaStartMs) &&
      Number.isSafeInteger(interval.mediaEndMs) &&
      interval.mediaStartMs >= 0 &&
      interval.mediaEndMs > interval.mediaStartMs &&
      interval.mediaEndMs <= durationMs,
  );
  const { effectiveVisiblePlaybackMs } = qualifiedExposure(valid);
  let uniqueWatchedMs = 0;
  let end = 0;
  for (const interval of valid.toSorted((a, b) => a.mediaStartMs - b.mediaStartMs)) {
    uniqueWatchedMs += Math.max(0, interval.mediaEndMs - Math.max(end, interval.mediaStartMs));
    end = Math.max(end, interval.mediaEndMs);
  }
  const watchedFraction = uniqueWatchedMs / durationMs;
  return {
    effectiveVisiblePlaybackMs,
    uniqueWatchedMs,
    watchedFraction,
    interested:
      effectiveVisiblePlaybackMs >= LONG_INTEREST_PLAYBACK_MS ||
      (effectiveVisiblePlaybackMs >= MIN_INTEREST_PLAYBACK_MS &&
        watchedFraction >= INTEREST_WATCHED_FRACTION),
  };
}
