import assert from "node:assert/strict";
import test from "node:test";
import { waitForObservationDelivery } from "./distribution-observation-barrier.ts";
import { createObservationFinalizer } from "./distribution-observation-finalizer.ts";

test("selection waits for both measurement and the already started closure", async () => {
  let measured;
  let closed;
  const measurement = new Promise((resolve) => {
    measured = resolve;
  });
  const closure = new Promise((resolve) => {
    closed = resolve;
  });
  let selected = false;
  const waiting = waitForObservationDelivery(
    [measurement, closure],
    new AbortController().signal,
  ).then(() => {
    selected = true;
  });
  measured(true);
  await Promise.resolve();
  assert.equal(selected, false);
  closed(true);
  await waiting;
  assert.equal(selected, true);
});

test("no pending delivery or a failed delivery does not delay navigation", async () => {
  const signal = new AbortController().signal;
  await waitForObservationDelivery([], signal);
  await waitForObservationDelivery(
    [Promise.reject(new Error("offline")), Promise.resolve(false)],
    signal,
  );
});

test("bounded wait releases navigation without canceling the measurement", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let release;
  let done = false;
  const measurement = new Promise((resolve) => {
    release = resolve;
  });
  const waiting = waitForObservationDelivery([measurement], new AbortController().signal).then(
    () => {
      done = true;
    },
  );
  t.mock.timers.tick(1499);
  await Promise.resolve();
  assert.equal(done, false);
  t.mock.timers.tick(1);
  await waiting;
  assert.equal(done, true);
  release(true);
  assert.equal(await measurement, true);
});

test("abort releases wait, including an already aborted request", async () => {
  const controller = new AbortController();
  const never = new Promise(() => {});
  const waiting = waitForObservationDelivery([never], controller.signal);
  controller.abort();
  await waiting;
  await waitForObservationDelivery([Promise.reject(new Error("offline"))], controller.signal);
});

test("reading pending closure never starts one and observes completion without replay", async () => {
  let sent = 0;
  const finalizer = createObservationFinalizer({
    permitted: () => true,
    settle: async () => true,
    send: async () => {
      sent++;
      return Response.json({ accepted: true });
    },
  });
  assert.equal(finalizer.pendingCompletion(), null);
  assert.equal(sent, 0);
  const finishing = finalizer.finish();
  assert.equal(finalizer.pendingCompletion(), finishing);
  await waitForObservationDelivery([finishing], new AbortController().signal);
  assert.equal(sent, 1);
  assert.equal(finalizer.pendingCompletion(), null);
  finalizer.dispose();
});
