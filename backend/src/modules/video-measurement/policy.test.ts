import assert from "node:assert/strict";
import { test } from "node:test";
import { measurementEnabled, measurementRef } from "./config";
import {
  deriveMeasurement,
  type MeasurementSnapshot,
  monotonicSnapshot,
  snapshotSchema,
} from "./policy";

const sample = (duration = 1000): MeasurementSnapshot => ({
  observation_id: "00000000-0000-4000-8000-000000000001",
  exposure_id: "receipt",
  revision: 1,
  elapsed_ms: Math.max(duration, 1000),
  visible_ms: Math.max(duration, 1000),
  longest_visible_ms: Math.max(duration, 1000),
  intervals: [
    {
      startMs: 0,
      endMs: duration,
      mediaStartMs: 0,
      mediaEndMs: duration,
      playbackRate: 1,
      visibleFraction: 0.8,
      playing: true,
      buffering: false,
      documentVisible: true,
    },
  ],
  events: [],
  closure: "scroll_pass",
  partial: false,
});
test("thresholds separate delivery, visibility, playback, skip, completion and unknown", () => {
  const none = { ...sample(), intervals: [], visible_ms: 0, longest_visible_ms: 0, closure: null };
  assert.equal(deriveMeasurement(none, 10000).effective_ms, null);
  assert.equal(deriveMeasurement(none, 10000).quick_skip, null);
  assert.equal(deriveMeasurement(sample(1999), 10000).quick_skip, true);
  assert.equal(deriveMeasurement(sample(2000), 10000).quick_skip, false);
  assert.equal(deriveMeasurement(sample(249), 10000).playback_observed, false);
  assert.equal(deriveMeasurement(sample(250), 10000).playback_observed, true);
  assert.equal(deriveMeasurement(sample(4999), 10000).qualified, false);
  assert.equal(deriveMeasurement(sample(5000), 10000).qualified, true);
  assert.deepEqual(deriveMeasurement(sample(7500), 10000).milestones, [25, 50, 75]);
  assert.deepEqual(deriveMeasurement(sample(10000), 10000).milestones, [25, 50, 75, 100]);
  assert.equal(deriveMeasurement({ ...sample(), partial: true }, 10000).quick_skip, null);
  assert.equal(
    deriveMeasurement({ ...sample(), closure: "detached" }, 10000).reliable_closure,
    false,
  );
  assert.equal(
    deriveMeasurement({ ...sample(), events: [{ sequence: 1, kind: "error", at_ms: 500 }] }, 10000)
      .quick_skip,
    null,
  );
});
test("snapshot admission rejects PII, wall clocks, overlapping sequences and evidence rollback", () => {
  assert.equal(snapshotSchema.safeParse({ ...sample(), user_id: "patient" }).success, false);
  assert.equal(snapshotSchema.safeParse({ ...sample(), elapsed_ms: Date.now() }).success, false);
  assert.equal(snapshotSchema.safeParse({ ...sample(), visible_ms: 2000 }).success, false);
  const before = { ...sample(), closure: null };
  assert.ok(monotonicSnapshot(before, { ...sample(2000), revision: 2 }));
  assert.equal(monotonicSnapshot(sample(), { ...sample(2000), revision: 2 }), false);
  assert.equal(monotonicSnapshot(before, { ...sample(500), revision: 2 }), false);
});
test("measurement fails closed by default and pseudonyms rotate by Sao Paulo day and purpose", () => {
  assert.equal(measurementEnabled({}), false);
  const key = "a".repeat(64);
  const before = new Date("2026-12-29T02:59:59Z"),
    after = new Date("2026-12-29T03:00:00Z");
  assert.notEqual(
    measurementRef("session", "synthetic", before, key),
    measurementRef("session", "synthetic", after, key),
  );
  assert.notEqual(
    measurementRef("session", "synthetic", before, key),
    measurementRef("flow", "synthetic", before, key),
  );
});
