import assert from "node:assert/strict";
import { test } from "node:test";
import { type PlaybackInterval, qualifiedExposure } from "./exposure-policy";

const interval = (change: Partial<PlaybackInterval> = {}): PlaybackInterval => ({
  startMs: 0,
  endMs: 5_000,
  visibleFraction: 0.8,
  playing: true,
  buffering: false,
  documentVisible: true,
  ...change,
});

test("approved five-second and eighty-percent boundaries are inclusive", () => {
  assert.equal(qualifiedExposure([interval()]).qualified, true);
  assert.equal(qualifiedExposure([interval({ endMs: 4_999 })]).qualified, false);
  assert.equal(qualifiedExposure([interval({ visibleFraction: 0.799 })]).qualified, false);
});

test("paused, buffering, background and invalid intervals do not consume opportunity", () => {
  for (const change of [
    { playing: false },
    { buffering: true },
    { documentVisible: false },
    { visibleFraction: Number.NaN },
    { visibleFraction: 1.1 },
    { startMs: -1 },
    { endMs: Number.POSITIVE_INFINITY },
    { startMs: 6_000 },
  ])
    assert.equal(qualifiedExposure([interval(change)]).effectiveVisiblePlaybackMs, 0);
});

test("overlapping or repeated intervals cannot multiply elapsed playback time", () => {
  const intervals = [
    interval({ endMs: 2_000 }),
    interval({ endMs: 2_000 }),
    interval({ startMs: 1_000, endMs: 3_000 }),
  ];
  assert.deepEqual(qualifiedExposure(intervals), {
    effectiveVisiblePlaybackMs: 3_000,
    qualified: false,
  });
  assert.deepEqual(qualifiedExposure(intervals.toReversed()), qualifiedExposure(intervals));
  assert.equal(
    qualifiedExposure([...intervals, interval({ startMs: 4_000, endMs: 6_000 })]).qualified,
    true,
  );
});
