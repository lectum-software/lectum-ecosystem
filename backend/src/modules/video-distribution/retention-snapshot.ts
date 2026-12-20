import type { PlaybackInterval } from "./exposure-policy";
import type { RetentionInterval } from "./retention-policy";
import { retentionSignal } from "./video-interest-policy";

export type MeasuredPlaybackInterval = PlaybackInterval & {
  mediaStartMs?: number;
  mediaEndMs?: number;
  playbackRate?: number;
};

export function trustedVideoDurationMs(seconds: number | null | undefined) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return null;
  const milliseconds = Math.round(seconds * 1000);
  return milliseconds > 0 && milliseconds <= 2_147_483_647 ? milliseconds : null;
}

// All intervals must include continuous media ranges. Legacy or mixed snapshots
// cannot establish coverage; their exposure measurement remains usable.
export function measuredRetention(
  intervals: readonly MeasuredPlaybackInterval[],
  durationMs: number | null | undefined,
) {
  if (!durationMs || !intervals.length) return null;
  let end = 0;
  for (const interval of intervals) {
    const { mediaStartMs, mediaEndMs, playbackRate } = interval;
    if (mediaStartMs === undefined && mediaEndMs === undefined && playbackRate === undefined)
      return null;
    if (
      !Number.isSafeInteger(durationMs) ||
      durationMs <= 0 ||
      !Number.isSafeInteger(interval.startMs) ||
      !Number.isSafeInteger(interval.endMs) ||
      interval.startMs < end ||
      interval.endMs <= interval.startMs ||
      !Number.isSafeInteger(mediaStartMs) ||
      !Number.isSafeInteger(mediaEndMs) ||
      mediaStartMs! < 0 ||
      mediaEndMs! <= mediaStartMs! ||
      mediaEndMs! > durationMs ||
      !Number.isFinite(playbackRate) ||
      playbackRate! <= 0 ||
      playbackRate! > 16 ||
      Math.abs(mediaEndMs! - mediaStartMs! - (interval.endMs - interval.startMs) * playbackRate!) >
        2
    )
      throw new Error("Invalid retention snapshot");
    end = interval.endMs;
  }
  return retentionSignal(intervals as readonly RetentionInterval[], durationMs);
}
