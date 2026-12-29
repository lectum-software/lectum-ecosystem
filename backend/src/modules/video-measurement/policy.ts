import { z } from "zod";
import { qualifiedExposure } from "@/modules/video-distribution/exposure-policy";
import { measuredRetention } from "@/modules/video-distribution/retention-snapshot";

export const MEASUREMENT_POLICY = "muse-video-v1";
export const MAX_OBSERVATION_MS = 6 * 60 * 60 * 1000;
export const RETENTION_MS = 30 * 86400000;
const ms = z.number().int().min(0).max(MAX_OBSERVATION_MS);
export const snapshotSchema = z
  .object({
    observation_id: z.uuid(),
    exposure_id: z.string().min(1).max(128),
    revision: z.number().int().min(1).max(100000),
    elapsed_ms: ms,
    visible_ms: ms,
    longest_visible_ms: ms,
    intervals: z
      .array(
        z
          .object({
            startMs: ms,
            endMs: ms,
            visibleFraction: z.literal(0.8),
            playing: z.literal(true),
            buffering: z.literal(false),
            documentVisible: z.literal(true),
            mediaStartMs: z.number().int().min(0).max(2147483647),
            mediaEndMs: z.number().int().min(1).max(2147483647),
            playbackRate: z.number().positive().max(16),
          })
          .strict(),
      )
      .max(1000),
    events: z
      .array(
        z
          .object({
            sequence: z.number().int().min(1).max(128),
            kind: z.enum(["unmute", "pause", "repeat", "ended", "error", "waiting", "stalled"]),
            at_ms: ms,
          })
          .strict(),
      )
      .max(128),
    closure: z.enum(["scroll_pass", "ended", "hidden", "detached"]).nullable(),
    partial: z.boolean(),
  })
  .strict()
  .superRefine((s, c) => {
    if (
      (!s.partial && (s.intervals.length === 1000 || s.events.length === 128)) ||
      s.visible_ms > s.elapsed_ms ||
      s.longest_visible_ms > s.visible_ms ||
      s.intervals.some(
        (i, index) =>
          i.endMs > s.elapsed_ms ||
          i.endMs <= i.startMs ||
          i.mediaEndMs <= i.mediaStartMs ||
          (index > 0 && i.startMs < s.intervals[index - 1].endMs),
      ) ||
      s.events.some(
        (e, i) =>
          e.sequence !== i + 1 ||
          e.at_ms > s.elapsed_ms ||
          (i > 0 && e.at_ms < s.events[i - 1].at_ms),
      )
    )
      c.addIssue({ code: "custom", message: "Invalid relative clock" });
  });
export type MeasurementSnapshot = z.infer<typeof snapshotSchema>;

export function deriveMeasurement(s: MeasurementSnapshot, durationMs: number | null) {
  // The public intake only accepts continuous, enriched playback samples.
  if (s.intervals.some((i) => i.mediaStartMs === undefined))
    throw new Error("Missing media evidence");
  const retention = measuredRetention(s.intervals, durationMs);
  const playback = qualifiedExposure(s.intervals);
  const effectiveMs = playback.effectiveVisiblePlaybackMs;
  if (effectiveMs > s.elapsed_ms || effectiveMs > s.visible_ms)
    throw new Error("Invalid playback clock");
  const kinds = s.events.map((e) => e.kind);
  const firstPlayback = s.intervals[0]?.startMs;
  const technical = s.events.some(
    (e) =>
      e.kind === "error" ||
      ((e.kind === "waiting" || e.kind === "stalled") &&
        firstPlayback !== undefined &&
        e.at_ms >= firstPlayback),
  );
  const exposed = s.longest_visible_ms >= 1000;
  const started = effectiveMs >= 250;
  const reliablyClosed =
    !s.partial &&
    !technical &&
    (s.closure === "scroll_pass" || (s.closure === "ended" && kinds.includes("ended")));
  const quickSkipEligible = reliablyClosed && exposed && started && retention !== null;
  const quickSkip = quickSkipEligible
    ? s.closure === "scroll_pass" && effectiveMs < 2000 && retention.uniqueWatchedMs < durationMs!
    : null;
  return {
    policy_version: MEASUREMENT_POLICY,
    exposed,
    playback_observed: started,
    effective_ms: s.intervals.length ? effectiveMs : null,
    unique_watched_ms: retention?.uniqueWatchedMs ?? null,
    watched_fraction: retention?.watchedFraction ?? null,
    qualified: s.intervals.length ? playback.qualified : null,
    milestones: retention
      ? [25, 50, 75, 100].filter((t) => retention.watchedFraction >= t / 100)
      : null,
    reliable_closure: reliablyClosed,
    quick_skip_eligible: quickSkipEligible,
    quick_skip: quickSkip,
    passed_without_measurable_playback: s.closure === "scroll_pass" && !started,
    technical_failure_observed: technical,
    events: Object.fromEntries(
      ["unmute", "pause", "repeat", "ended", "error", "waiting", "stalled"].map((k) => [
        k,
        kinds.filter((x) => x === k).length,
      ]),
    ),
    status: s.partial
      ? "partial_measurement"
      : technical
        ? "technical_failure"
        : !exposed
          ? "received_without_effective_exposure"
          : !started
            ? "exposed_without_measurable_playback"
            : !reliablyClosed
              ? "playback_without_reliable_closure"
              : "measured_closed",
  };
}
export function monotonicSnapshot(previous: MeasurementSnapshot, next: MeasurementSnapshot) {
  if (
    previous.closure !== null ||
    next.revision <= previous.revision ||
    next.elapsed_ms < previous.elapsed_ms ||
    next.visible_ms < previous.visible_ms ||
    next.longest_visible_ms < previous.longest_visible_ms ||
    (previous.partial && !next.partial) ||
    previous.events.some((e, i) => JSON.stringify(e) !== JSON.stringify(next.events[i]))
  )
    return false;
  // Completed intervals are immutable. Only the last continuous interval may grow.
  return previous.intervals.every((p, i) => {
    const n = next.intervals[i];
    if (!n) return false;
    const last = i === previous.intervals.length - 1;
    return (
      p.startMs === n.startMs &&
      p.mediaStartMs === n.mediaStartMs &&
      p.playbackRate === n.playbackRate &&
      p.visibleFraction === n.visibleFraction &&
      p.playing === n.playing &&
      p.buffering === n.buffering &&
      p.documentVisible === n.documentVisible &&
      (last
        ? n.endMs >= p.endMs && n.mediaEndMs! >= p.mediaEndMs!
        : n.endMs === p.endMs && n.mediaEndMs === p.mediaEndMs)
    );
  });
}
