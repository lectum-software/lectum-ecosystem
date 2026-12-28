export const QUALIFIED_EXPOSURE_MS = 5_000;
export const QUALIFIED_VISIBLE_FRACTION = 0.8;

// Trusted, normalized intervals on the session clock (not media playhead).
// Browser payload admission, heartbeat limits and durable deduplication belong
// to the tracking boundary. This policy does not validate arbitrary client claims.
export type PlaybackInterval = {
  startMs: number;
  endMs: number;
  visibleFraction: number;
  playing: boolean;
  buffering: boolean;
  documentVisible: boolean;
};

export function qualifiedExposure(intervals: readonly PlaybackInterval[]) {
  const valid = intervals
    .filter(
      (interval) =>
        Number.isSafeInteger(interval.startMs) &&
        Number.isSafeInteger(interval.endMs) &&
        interval.startMs >= 0 &&
        interval.endMs > interval.startMs &&
        Number.isFinite(interval.visibleFraction) &&
        interval.visibleFraction >= QUALIFIED_VISIBLE_FRACTION &&
        interval.visibleFraction <= 1 &&
        interval.playing &&
        !interval.buffering &&
        interval.documentVisible,
    )
    .toSorted((left, right) => left.startMs - right.startMs || left.endMs - right.endMs);
  let effectiveVisiblePlaybackMs = 0;
  let end = 0;
  for (const interval of valid) {
    effectiveVisiblePlaybackMs += Math.max(0, interval.endMs - Math.max(end, interval.startMs));
    end = Math.max(end, interval.endMs);
  }
  return {
    effectiveVisiblePlaybackMs,
    qualified: effectiveVisiblePlaybackMs >= QUALIFIED_EXPOSURE_MS,
  };
}
