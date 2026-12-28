import assert from "node:assert/strict";
import test from "node:test";
import { exposureHeartbeatSchema } from "./exposure-tracking-service";
import {
  type MeasuredPlaybackInterval,
  measuredRetention,
  trustedVideoDurationMs,
} from "./retention-snapshot";

const interval = (overrides: Partial<MeasuredPlaybackInterval> = {}): MeasuredPlaybackInterval => ({
  startMs: 0,
  endMs: 2500,
  mediaStartMs: 0,
  mediaEndMs: 2500,
  playbackRate: 1,
  visibleFraction: 0.8,
  playing: true,
  buffering: false,
  documentVisible: true,
  ...overrides,
});

test("duration is bounded server metadata, never a fabricated legacy value", () => {
  assert.equal(trustedVideoDurationMs(10.25), 10250);
  for (const seconds of [undefined, null, 0, -1, Infinity, NaN, 3e9])
    assert.equal(trustedVideoDurationMs(seconds), null);
  assert.equal(measuredRetention([interval()], null), null);
  assert.equal(measuredRetention([], 10000), null);
  assert.equal(
    measuredRetention(
      [interval({ mediaStartMs: undefined, mediaEndMs: undefined, playbackRate: undefined })],
      10000,
    ),
    null,
  );
});

test("coverage and real attention stay separate across speed and replay", () => {
  const first = interval({ mediaEndMs: 5000, playbackRate: 2 });
  const replay = interval({ startMs: 2500, endMs: 5000, mediaEndMs: 5000, playbackRate: 2 });
  const result = measuredRetention([first, replay], 10000)!;
  assert.equal(result.uniqueWatchedMs, 5000);
  assert.equal(result.effectiveVisiblePlaybackMs, 5000);
  assert.equal(result.tier, 50);
  assert.equal(result.interested, false);
  assert.equal(measuredRetention([interval({ visibleFraction: 0.79 })], 10000)!.tier, 0);
});

test("impossible ranges, overlapping clocks, stalls and seek jumps are rejected", () => {
  for (const state of [
    { mediaStartMs: -1 },
    { mediaEndMs: 10001 },
    { mediaEndMs: 2501.5 },
    { mediaEndMs: 1 },
    { mediaEndMs: 9000 },
    { playbackRate: 0 },
    { playbackRate: NaN },
    { mediaStartMs: undefined },
  ])
    assert.throws(() => measuredRetention([interval(state)], 10000));
  assert.throws(() => measuredRetention([interval(), interval()], 10000));
  assert.throws(() => measuredRetention([interval({ startMs: -1 })], 10000));
});

test("heartbeat accepts legacy and complete media intervals, never partial metadata or client duration", () => {
  const body = { exposureId: "issued", intervals: [interval()] };
  assert.equal(exposureHeartbeatSchema.safeParse(body).success, true);
  assert.equal(exposureHeartbeatSchema.safeParse({ ...body, durationMs: 10000 }).success, false);
  assert.equal(
    exposureHeartbeatSchema.safeParse({ ...body, intervals: [interval({ mediaEndMs: undefined })] })
      .success,
    false,
  );
  assert.equal(
    exposureHeartbeatSchema.safeParse({
      ...body,
      intervals: [
        interval({ mediaStartMs: undefined, mediaEndMs: undefined, playbackRate: undefined }),
      ],
    }).success,
    true,
  );
});
