import assert from "node:assert/strict";
import { test } from "node:test";
import { type RetentionInterval, retentionInterest } from "./retention-policy";

const sample = (overrides: Partial<RetentionInterval> = {}): RetentionInterval => ({
  startMs: 0,
  endMs: 15_000,
  mediaStartMs: 0,
  mediaEndMs: 15_000,
  visibleFraction: 0.8,
  playing: true,
  buffering: false,
  documentVisible: true,
  ...overrides,
});

test("retention requires both half the content and fifteen effective seconds", () => {
  assert.equal(retentionInterest([sample()], 30_000).interested, true);
  assert.equal(retentionInterest([sample()], 30_001).interested, false);
  assert.equal(
    retentionInterest([sample({ endMs: 14_999, mediaEndMs: 14_999 })], 20_000).interested,
    false,
  );
});

test("sixty effective seconds qualify independently of percentage", () => {
  assert.equal(
    retentionInterest([sample({ endMs: 60_000, mediaEndMs: 60_000 })], 420_000).interested,
    true,
  );
  assert.equal(
    retentionInterest([sample({ endMs: 59_999, mediaEndMs: 59_999 })], 420_000).interested,
    false,
  );
});

test("hidden, buffering, paused and insufficiently visible playback do not qualify", () => {
  for (const state of [
    { documentVisible: false },
    { buffering: true },
    { playing: false },
    { visibleFraction: 0.799 },
  ]) {
    assert.equal(retentionInterest([sample(state)], 30_000).interested, false);
  }
});

test("retries and replay do not inflate unique content coverage", () => {
  const first = sample({ endMs: 10_000, mediaEndMs: 10_000 });
  const replay = sample({ startMs: 10_000, endMs: 20_000, mediaEndMs: 10_000 });
  const result = retentionInterest([first, first, replay], 30_000);
  assert.equal(result.effectiveVisiblePlaybackMs, 20_000);
  assert.equal(result.uniqueWatchedMs, 10_000);
  assert.equal(result.interested, false);
});

test("a seek gap is not watched content", () => {
  const result = retentionInterest(
    [
      sample({ endMs: 5_000, mediaEndMs: 5_000 }),
      sample({ startMs: 5_000, endMs: 20_000, mediaStartMs: 105_000, mediaEndMs: 120_000 }),
    ],
    120_000,
  );
  assert.equal(result.uniqueWatchedMs, 20_000);
  assert.equal(result.interested, false);
});

test("invalid duration and media boundaries cannot become interest", () => {
  for (const duration of [0, -1, NaN, Infinity])
    assert.throws(() => retentionInterest([], duration));
  assert.equal(retentionInterest([sample({ mediaEndMs: 30_001 })], 30_000).interested, false);
});
