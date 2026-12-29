import { DistributionPlaybackAccumulator, type PlaybackSample } from "./distribution-playback";

type EventKind = "unmute" | "pause" | "repeat" | "ended" | "error" | "waiting" | "stalled";
export function createVideoMeasurement(observationId: string, exposureId: string) {
  const playback = new DistributionPlaybackAccumulator();
  const events: { sequence: number; kind: EventKind; at_ms: number }[] = [];
  let previous: PlaybackSample | null = null;
  let visibleMs = 0;
  let continuous = 0;
  let longest = 0;
  let revision = 0;
  let elapsed = 0;
  let partial = false;
  const visible = (s: PlaybackSample) => s.documentVisible && s.visibleFraction >= 0.8;
  return {
    sample(s: PlaybackSample) {
      if (!Number.isFinite(s.elapsedMs) || s.elapsedMs < elapsed) {
        partial = true;
        return;
      }
      elapsed = Math.min(21600000, Math.round(s.elapsedMs));
      if (s.elapsedMs > 21600000) partial = true;
      const delta = previous ? elapsed - previous.elapsedMs : 0;
      if (previous && visible(previous) && visible(s) && delta > 0 && delta <= 1000) {
        visibleMs += Math.round(delta);
        continuous += Math.round(delta);
        longest = Math.max(longest, continuous);
      } else continuous = 0;
      playback.sample({ ...s, elapsedMs: elapsed });
      previous = { ...s, elapsedMs: elapsed };
      if (playback.snapshot().length >= 1000) partial = true;
    },
    boundary() {
      previous = null;
      continuous = 0;
      playback.boundary();
    },
    event(kind: EventKind, atMs: number) {
      if (events.length >= 128) {
        partial = true;
        return;
      }
      const at = Math.min(21600000, Math.max(elapsed, Math.round(atMs)));
      elapsed = at;
      events.push({ sequence: events.length + 1, kind, at_ms: at });
      if (events.length === 128) partial = true;
    },
    snapshot(closure: "scroll_pass" | "ended" | "hidden" | "detached" | null = null) {
      return {
        observation_id: observationId,
        exposure_id: exposureId,
        revision: ++revision,
        elapsed_ms: elapsed,
        visible_ms: Math.min(visibleMs, elapsed),
        longest_visible_ms: Math.min(longest, visibleMs, elapsed),
        intervals: playback.snapshot(),
        events: events.map((e) => ({ ...e })),
        closure,
        partial,
      };
    },
  };
}
export type VideoMeasurementSnapshot = ReturnType<
  ReturnType<typeof createVideoMeasurement>["snapshot"]
>;
