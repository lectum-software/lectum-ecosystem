import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".") && !specifier.endsWith(".ts"))
        return next(`${specifier}.ts`, context);
      throw error;
    }
  },
});

import assert from "node:assert/strict";
import test from "node:test";

const { createVideoMeasurement } = await import("./muse-video-measurement.ts");
const { createVideoMeasurementTransport } = await import("./muse-video-transport.ts");

const sample = (c, ms, other = {}) =>
  c.sample({
    elapsedMs: ms,
    mediaSeconds: ms / 1000,
    playbackRate: 1,
    visibleFraction: 0.8,
    playing: true,
    buffering: false,
    documentVisible: true,
    ...other,
  });
test("visibility is separate from playback; pauses, replay and mute transitions are independent", () => {
  const c = createVideoMeasurement("observation", "delivery");
  for (let ms = 0; ms <= 1000; ms += 250) sample(c, ms, { playing: false, mediaSeconds: 0 });
  let s = c.snapshot();
  assert.equal(s.visible_ms, 1000);
  assert.deepEqual(s.intervals, []);
  c.boundary();
  for (let ms = 1250; ms <= 2250; ms += 250) sample(c, ms, { mediaSeconds: (ms - 1250) / 1000 });
  c.event("pause", 2250);
  c.event("unmute", 2250);
  c.event("repeat", 2250);
  s = c.snapshot("scroll_pass");
  assert.equal(
    s.intervals.reduce((n, i) => n + i.endMs - i.startMs, 0),
    1000,
  );
  assert.deepEqual(
    s.events.map((e) => e.kind),
    ["pause", "unmute", "repeat"],
  );
});
test("fast scroll, hidden time, buffering and divergent clock do not manufacture watching", () => {
  const c = createVideoMeasurement("observation", "delivery");
  sample(c, 0);
  sample(c, 250);
  c.boundary();
  sample(c, 30000, { documentVisible: false });
  sample(c, 30250, { documentVisible: false });
  sample(c, 30500, { buffering: true });
  sample(c, 30750, { buffering: true });
  const s = c.snapshot("detached");
  assert.equal(s.visible_ms, 500);
  assert.equal(
    s.intervals.reduce((n, i) => n + i.endMs - i.startMs, 0),
    250,
  );
  sample(c, 1);
  assert.equal(c.snapshot().partial, true);
});
test("network retries retain identity and latest cumulative snapshot without blocking caller", async () => {
  const c = createVideoMeasurement("observation", "delivery");
  sample(c, 0);
  sample(c, 250);
  const first = c.snapshot();
  sample(c, 500);
  const second = c.snapshot("scroll_pass");
  const calls = [],
    scheduled = [];
  const transport = createVideoMeasurementTransport({
    permitted: () => true,
    schedule: (fn) => {
      scheduled.push(fn);
      return () => {};
    },
    send: async (s) => {
      calls.push(s);
      return new Response(JSON.stringify({ accepted: true }), {
        status: calls.length === 1 ? 503 : 200,
      });
    },
  });
  transport.enqueue(first);
  transport.enqueue(second);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls.length, 1);
  scheduled.shift()();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls.length, 2);
  assert.equal(calls[1].revision, second.revision);
  assert.equal(calls[1].observation_id, calls[0].observation_id);
  transport.enqueue(first);
  assert.equal(calls.length, 2);
  transport.stop();
});
test("revocation stops retries and never persists an outbox", async () => {
  let allowed = true,
    calls = 0,
    retry;
  const c = createVideoMeasurement("observation", "delivery");
  const t = createVideoMeasurementTransport({
    permitted: () => allowed,
    schedule: (fn) => {
      retry = fn;
      return () => {};
    },
    send: async () => {
      calls++;
      throw new Error("offline");
    },
  });
  t.enqueue(c.snapshot());
  await new Promise((r) => setTimeout(r, 10));
  allowed = false;
  retry();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls, 1);
});
