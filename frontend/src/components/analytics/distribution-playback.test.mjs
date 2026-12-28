import assert from "node:assert/strict";
import test from "node:test";
import {
  DistributionPlaybackAccumulator,
  observeDistributionPlayback,
} from "./distribution-playback.ts";

const base = {
  elapsedMs: 0,
  mediaSeconds: 0,
  playbackRate: 1,
  visibleFraction: 0.8,
  playing: true,
  buffering: false,
  documentVisible: true,
};
const sample = (accumulator, elapsedMs, overrides = {}) =>
  accumulator.sample({ ...base, elapsedMs, mediaSeconds: elapsedMs / 1000, ...overrides });
const total = (accumulator) =>
  accumulator.snapshot().reduce((sum, value) => sum + value.endMs - value.startMs, 0);

test("five real visible seconds compact into one cumulative interval", () => {
  const accumulator = new DistributionPlaybackAccumulator();
  for (let time = 0; time <= 5000; time += 250) sample(accumulator, time);
  assert.equal(total(accumulator), 5000);
  assert.equal(accumulator.snapshot().length, 1);
  const copy = accumulator.snapshot();
  copy[0].endMs = 100000;
  assert.equal(total(accumulator), 5000);
  sample(accumulator, 5000);
  assert.equal(total(accumulator), 5000);
});

test("hidden, partially visible, paused, buffering and invalid samples earn nothing", () => {
  for (const overrides of [
    { visibleFraction: 0.799 },
    { documentVisible: false },
    { playing: false },
    { buffering: true },
    { playbackRate: 0 },
    { mediaSeconds: NaN },
  ]) {
    const accumulator = new DistributionPlaybackAccumulator();
    sample(accumulator, 0);
    sample(accumulator, 250, overrides);
    sample(accumulator, 500);
    assert.equal(total(accumulator), 0);
    sample(accumulator, 750);
    assert.equal(total(accumulator), 250);
  }
});

test("seeks, stalled playhead and suspended timers never become watched time", () => {
  const accumulator = new DistributionPlaybackAccumulator();
  sample(accumulator, 0);
  sample(accumulator, 250, { mediaSeconds: 60 });
  sample(accumulator, 500, { mediaSeconds: 60 });
  sample(accumulator, 30000, { mediaSeconds: 90 });
  accumulator.boundary();
  sample(accumulator, 30250, { mediaSeconds: 90.25 });
  assert.equal(total(accumulator), 0);
  sample(accumulator, 30500, { mediaSeconds: 90.5 });
  assert.equal(total(accumulator), 250);
});

test("playback rate counts elapsed real time and never credits a rate transition", () => {
  for (const playbackRate of [0.5, 1, 2]) {
    const accumulator = new DistributionPlaybackAccumulator();
    sample(accumulator, 0, { playbackRate });
    sample(accumulator, 500, { playbackRate, mediaSeconds: 0.5 * playbackRate });
    assert.equal(total(accumulator), 500);
    sample(accumulator, 750, { playbackRate: 3, mediaSeconds: 0.75 });
    assert.equal(total(accumulator), 500);
  }
});

test("fragment cap preserves previous snapshots and clear forgets the consent scope", () => {
  const accumulator = new DistributionPlaybackAccumulator();
  for (let i = 0; i < 1100; i++) {
    accumulator.boundary();
    sample(accumulator, i * 1000);
    sample(accumulator, i * 1000 + 250);
  }
  assert.equal(accumulator.snapshot().length, 1000);
  assert.equal(total(accumulator), 250000);
  accumulator.clear();
  assert.deepEqual(accumulator.snapshot(), []);
});

test("media coverage preserves replay and seek boundaries instead of joining unseen content", () => {
  const accumulator = new DistributionPlaybackAccumulator();
  sample(accumulator, 0);
  sample(accumulator, 500);
  accumulator.boundary();
  sample(accumulator, 1000, { mediaSeconds: 0 });
  sample(accumulator, 1500, { mediaSeconds: 0.5 });
  accumulator.boundary();
  sample(accumulator, 2000, { mediaSeconds: 9 });
  sample(accumulator, 2500, { mediaSeconds: 9.5 });
  assert.deepEqual(
    accumulator.snapshot().map(({ mediaStartMs, mediaEndMs }) => [mediaStartMs, mediaEndMs]),
    [
      [0, 500],
      [0, 500],
      [9000, 9500],
    ],
  );
  assert.equal(total(accumulator), 1500);
});

test("fractional clocks and rates produce server-admissible coverage", () => {
  for (const playbackRate of [0.5, 1, 1.25, 1.5, 2, 16]) {
    const accumulator = new DistributionPlaybackAccumulator();
    for (let i = 0; i < 500; i++) {
      const elapsedMs = i * 250.37;
      sample(accumulator, elapsedMs, {
        playbackRate,
        mediaSeconds: (elapsedMs * playbackRate) / 1000,
      });
    }
    let end = 0;
    for (const interval of accumulator.snapshot()) {
      assert.ok(interval.startMs >= end);
      assert.ok(interval.mediaEndMs > interval.mediaStartMs);
      assert.ok(
        Math.abs(
          interval.mediaEndMs -
            interval.mediaStartMs -
            (interval.endMs - interval.startMs) * playbackRate,
        ) <= 2,
      );
      end = interval.endMs;
    }
  }
});

test("fractional clock rounding does not leave gaps in normal continuous playback", () => {
  const accumulator = new DistributionPlaybackAccumulator();
  for (let i = 0; i <= 40; i++) {
    sample(accumulator, 0.37 + i * 250.17, { mediaSeconds: (i * 250.17) / 1000 });
  }
  const intervals = accumulator.snapshot();
  assert.equal(intervals.length, 1);
  assert.equal(intervals[0].mediaStartMs, 0);
  assert.equal(intervals[0].mediaEndMs, 10007);
});

test("DOM observer respects boundaries, consent revocation and teardown", () => {
  let time = 0;
  let callback;
  let intersection;
  let disconnected = false;
  let cancelled = false;
  let permission = true;
  let passed = 0;
  let modal = false;
  const snapshots = [];
  const originalObserver = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = class {
    constructor(handler) {
      intersection = handler;
    }
    observe() {}
    disconnect() {
      disconnected = true;
    }
  };
  try {
    const win = Object.assign(new EventTarget(), {
      performance: { now: () => time },
      setInterval: (handler) => {
        callback = handler;
        return 1;
      },
      clearInterval: () => {
        cancelled = true;
      },
    });
    const doc = Object.assign(new EventTarget(), {
      defaultView: win,
      visibilityState: "visible",
      querySelector: () => modal,
    });
    const video = Object.assign(new EventTarget(), {
      ownerDocument: doc,
      readyState: 4,
      paused: false,
      ended: false,
      seeking: false,
      currentTime: 0,
      playbackRate: 1,
      closest: () => null,
    });
    const accumulator = new DistributionPlaybackAccumulator();
    const stop = observeDistributionPlayback({
      video,
      accumulator,
      startedAt: 0,
      permitted: () => permission,
      onSnapshot: (intervals) => snapshots.push(intervals),
      onPassed: () => {
        passed++;
      },
    });
    const tick = () => {
      time += 250;
      video.currentTime += 0.25;
      callback();
    };
    intersection([{ target: video, isIntersecting: true, intersectionRatio: 0.8 }]);
    video.readyState = 0;
    video.dispatchEvent(new Event("emptied"));
    assert.equal(cancelled, false, "initial HLS attachment must not retire measurement");
    video.readyState = 4;
    video.dispatchEvent(new Event("canplay"));
    for (let i = 0; i < 20; i++) tick();
    assert.equal(snapshots[0][0].endMs, 5000);
    const outside = (width, height) => [
      {
        target: video,
        isIntersecting: false,
        intersectionRatio: 0,
        boundingClientRect: { bottom: -1, width, height },
      },
    ];
    intersection(outside(0, 0));
    assert.equal(passed, 0, "hiding a player is not a scroll past it");
    modal = true;
    intersection(outside(320, 240));
    assert.equal(passed, 0, "opening fullscreen does not close the inline observation");
    modal = false;
    intersection(outside(320, 240));
    intersection(outside(320, 240));
    assert.equal(passed, 1);
    intersection([{ target: video, isIntersecting: true, intersectionRatio: 0.8 }]);
    video.dispatchEvent(new Event("waiting"));
    for (let i = 0; i < 20; i++) tick();
    assert.equal(snapshots.length, 1);
    video.dispatchEvent(new Event("playing"));
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    for (let i = 0; i < 20; i++) tick();
    assert.equal(snapshots.length, 1);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    for (let i = 0; i < 20; i++) tick();
    assert.equal(snapshots.length, 2);
    win.dispatchEvent(new Event("pagehide"));
    time += 60000;
    win.dispatchEvent(new Event("pageshow"));
    for (let i = 0; i < 20; i++) tick();
    assert.equal(snapshots.length, 3);
    assert.equal(
      snapshots[2].reduce((sum, item) => sum + item.endMs - item.startMs, 0),
      15000,
    );
    time += 100;
    video.currentTime += 0.1;
    video.ended = true;
    video.paused = true;
    video.dispatchEvent(new Event("ended"));
    assert.equal(total(accumulator), 15100, "final partial timer interval is retained");
    video.ended = false;
    video.paused = false;
    stop();
    time += 30000;
    const stopSecondPlayer = observeDistributionPlayback({
      video,
      accumulator,
      startedAt: 0,
      permitted: () => permission,
      onSnapshot: (intervals) => snapshots.push(intervals),
    });
    intersection([{ target: video, isIntersecting: true, intersectionRatio: 0.8 }]);
    for (let i = 0; i < 10; i++) tick();
    stop(); // React may detach the previous ref after the replacement is mounted.
    for (let i = 0; i < 10; i++) tick();
    assert.equal(snapshots.length, 5);
    assert.equal(total(accumulator), 20100);
    permission = false;
    tick();
    assert.equal(disconnected, true);
    assert.equal(cancelled, true);
    permission = true;
    stopSecondPlayer();
    video.dispatchEvent(new Event("playing"));
    for (let i = 0; i < 20; i++) tick();
    assert.equal(snapshots.length, 5);
    const sourceSnapshots = [];
    const stopThirdPlayer = observeDistributionPlayback({
      video,
      permitted: () => true,
      onSnapshot: (intervals) => sourceSnapshots.push(intervals),
    });
    intersection([{ target: video, isIntersecting: true, intersectionRatio: 0.8 }]);
    for (let i = 0; i < 20; i++) tick();
    video.dispatchEvent(new Event("emptied"));
    const beforeReplacement = sourceSnapshots.length;
    video.dispatchEvent(new Event("canplay"));
    for (let i = 0; i < 20; i++) tick();
    assert.equal(
      sourceSnapshots.length,
      beforeReplacement,
      "later source replacement retires old collector",
    );
    stopThirdPlayer();
  } finally {
    if (originalObserver) globalThis.IntersectionObserver = originalObserver;
    else delete globalThis.IntersectionObserver;
  }
});
