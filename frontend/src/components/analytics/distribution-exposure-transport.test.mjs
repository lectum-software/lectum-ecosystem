import assert from "node:assert/strict";
import test from "node:test";
import { createExposureTransport } from "./distribution-exposure-transport.ts";

const snapshot = (endMs = 5000) => ({
  exposureId: "server-delivery",
  visitor_id: "visitor-123",
  session_id: "session-123",
  measurement_allowed: true,
  intervals: [
    {
      startMs: 0,
      endMs,
      visibleFraction: 0.8,
      playing: true,
      buffering: false,
      documentVisible: true,
    },
  ],
});
const tick = () => new Promise((resolve) => setImmediate(resolve));
test("settlement waits for all queued playback before allowing observation closure", async () => {
  const receipts = [];
  const transport = createExposureTransport({
    permitted: () => true,
    send: () => new Promise((resolve) => receipts.push(resolve)),
  });
  transport.enqueue(snapshot());
  transport.enqueue(snapshot(8000));
  let settled = false;
  const waiting = transport.waitUntilSettled().then((result) => {
    settled = true;
    return result;
  });
  receipts[0](Response.json({ accepted: true }));
  await tick();
  assert.equal(settled, false);
  assert.equal(receipts.length, 2);
  receipts[1](Response.json({ accepted: true }));
  assert.equal(await waiting, true);
  transport.stop();
});
test("stopping transport releases settlement as failure, not successful measurement", async () => {
  const transport = createExposureTransport({
    permitted: () => true,
    send: () => new Promise(() => {}),
  });
  transport.enqueue(snapshot());
  const waiting = transport.waitUntilSettled();
  transport.stop();
  assert.equal(await waiting, false);
});
const accepted = () => Response.json({ accepted: true });
const measured = (endMs = 5000) => {
  const body = snapshot(endMs);
  Object.assign(body.intervals[0], { mediaStartMs: 0, mediaEndMs: endMs, playbackRate: 1 });
  return body;
};

test("old servers only receive legacy intervals even when coverage is available", async () => {
  const calls = [];
  const transport = createExposureTransport({
    permitted: () => true,
    send: async (body) => {
      calls.push(body);
      return accepted();
    },
  });
  transport.enqueue(measured());
  await tick();
  transport.enqueue(measured(6000));
  await tick();
  assert.deepEqual(calls, [snapshot(), snapshot(6000)]);
  transport.stop();
});

test("capability confirmation backfills coverage once on the same exposure", async () => {
  const calls = [];
  const transport = createExposureTransport({
    permitted: () => true,
    send: async (body) => {
      calls.push(body);
      return Response.json({ accepted: true, retentionSupported: true });
    },
  });
  transport.enqueue(measured());
  await tick();
  assert.deepEqual(calls, [snapshot(), measured()]);
  transport.enqueue(measured());
  await tick();
  assert.equal(calls.length, 2);
  transport.enqueue(measured(6000));
  await tick();
  assert.deepEqual(calls[2], measured(6000));
  transport.stop();
});

test("revoked permission prevents capability upgrade and backfill", async () => {
  let permitted = true;
  let calls = 0;
  const transport = createExposureTransport({
    permitted: () => permitted,
    send: async () => {
      calls += 1;
      permitted = false;
      return Response.json({ accepted: true, retentionSupported: true });
    },
  });
  transport.enqueue(measured());
  await tick();
  assert.equal(calls, 1);
});

test("capability upgrade keeps the latest queued coverage and retries it without downgrading", async () => {
  const calls = [];
  const timers = scheduler();
  let finishNegotiation;
  const transport = createExposureTransport({
    permitted: () => true,
    schedule: timers.schedule,
    send: async (body) => {
      calls.push(body);
      if (calls.length === 1)
        return new Promise((resolve) => {
          finishNegotiation = resolve;
        });
      if (calls.length === 2) throw new Error("offline");
      return Response.json({ accepted: true, retentionSupported: true });
    },
  });
  transport.enqueue(measured());
  transport.enqueue(measured(6000));
  finishNegotiation(Response.json({ accepted: true, retentionSupported: true }));
  await tick();
  assert.deepEqual(calls, [snapshot(), measured(6000)]);
  timers.fire(2000);
  await tick();
  assert.deepEqual(calls[2], measured(6000));
  assert.equal(timers.size, 0);
  transport.stop();
});
const scheduler = () => {
  const timers = new Set();
  return {
    schedule(callback, delay) {
      const timer = { callback, delay };
      timers.add(timer);
      return () => timers.delete(timer);
    },
    fire(delay) {
      for (const timer of [...timers])
        if (timer.delay === delay) {
          timers.delete(timer);
          timer.callback();
        }
    },
    get size() {
      return timers.size;
    },
  };
};

test("single flight coalesces cumulative snapshots and ignores old or duplicate snapshots", async () => {
  const calls = [];
  let resolve;
  const timers = scheduler();
  const transport = createExposureTransport({
    permitted: () => true,
    schedule: timers.schedule,
    send: (body) => {
      calls.push(body);
      return new Promise((done) => {
        resolve = done;
      });
    },
  });
  const first = snapshot();
  transport.enqueue(first);
  first.intervals[0].endMs = 999999;
  transport.enqueue(snapshot(6000));
  transport.enqueue(snapshot(7000));
  transport.enqueue(snapshot(5500));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].intervals[0].endMs, 5000);
  resolve(accepted());
  await tick();
  assert.equal(calls.length, 2);
  assert.equal(calls[1].intervals[0].endMs, 7000);
  resolve(accepted());
  await tick();
  transport.enqueue(snapshot(7000));
  transport.enqueue(snapshot(6000));
  assert.equal(calls.length, 2);
  assert.equal(timers.size, 0);
  transport.stop();
});

test("network and rate-limit retries are bounded and resend cumulative evidence", async () => {
  const timers = scheduler();
  const calls = [];
  const transport = createExposureTransport({
    permitted: () => true,
    schedule: timers.schedule,
    send: async (body) => {
      calls.push(body);
      return new Response(null, { status: 429 });
    },
  });
  transport.enqueue(snapshot());
  await tick();
  transport.enqueue(snapshot(6000));
  assert.equal(calls.length, 1);
  timers.fire(2000);
  await tick();
  timers.fire(4000);
  await tick();
  assert.deepEqual(
    calls.map((call) => call.intervals[0].endMs),
    [5000, 6000, 6000],
  );
  transport.enqueue(snapshot(7000));
  assert.equal(calls.length, 3);
  assert.equal(timers.size, 0);
});

test("refusal, disabled route and invalid response stop this delivery without retry", async () => {
  for (const response of [
    Response.json({ accepted: false }),
    new Response(null, { status: 204 }),
    new Response(null, { status: 400 }),
    Response.json({ data: { accepted: true } }),
    new Response("not-json", { status: 200 }),
  ]) {
    const timers = scheduler();
    let calls = 0;
    const transport = createExposureTransport({
      permitted: () => true,
      schedule: timers.schedule,
      send: async () => {
        calls += 1;
        return response;
      },
    });
    transport.enqueue(snapshot());
    await tick();
    transport.enqueue(snapshot(6000));
    assert.equal(calls, 1);
    assert.equal(timers.size, 0);
  }
});

test("permission is checked on retry and revocation aborts an active request", async () => {
  let permitted = true;
  let calls = 0;
  const timers = scheduler();
  const transport = createExposureTransport({
    permitted: () => permitted,
    schedule: timers.schedule,
    send: async () => {
      calls += 1;
      throw new Error("offline");
    },
  });
  transport.enqueue(snapshot());
  await tick();
  permitted = false;
  timers.fire(2000);
  await tick();
  assert.equal(calls, 1);
  assert.equal(timers.size, 0);
  let signal;
  permitted = true;
  const active = createExposureTransport({
    permitted: () => permitted,
    schedule: timers.schedule,
    send: (_, value) => {
      signal = value;
      return new Promise((_, reject) =>
        value.addEventListener("abort", () => reject(new Error("aborted")), { once: true }),
      );
    },
  });
  active.enqueue(snapshot());
  permitted = false;
  active.enqueue(snapshot(6000));
  await tick();
  assert.equal(signal.aborted, true);
  assert.equal(timers.size, 0);
});

test("timeout retries at most twice and changed identity stops the sender", async () => {
  const timers = scheduler();
  let calls = 0;
  const transport = createExposureTransport({
    permitted: () => true,
    schedule: timers.schedule,
    send: (_, signal) => {
      calls += 1;
      return new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true }),
      );
    },
  });
  transport.enqueue(snapshot());
  timers.fire(10000);
  await tick();
  timers.fire(2000);
  assert.equal(calls, 2);
  transport.enqueue({ ...snapshot(6000), visitor_id: "another-visitor" });
  await tick();
  assert.equal(calls, 2);
  assert.equal(timers.size, 0);
});
