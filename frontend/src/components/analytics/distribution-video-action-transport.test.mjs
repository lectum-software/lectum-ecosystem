import assert from "node:assert/strict";
import test from "node:test";
import { createDistributionVideoActionTransport } from "./distribution-video-action-transport.ts";

const identity = () => ({
  scope: "account:permission-1",
  visitor_id: "visitor-1",
  session_id: "session-1",
});
const tick = () => new Promise((resolve) => setImmediate(resolve));
function setup(send = async () => {}, timeoutMs = 50) {
  let current = identity();
  const calls = [];
  const transport = createDistributionVideoActionTransport({
    context: () => current,
    send: async (body, signal) => {
      calls.push(body);
      return send(body, signal);
    },
    timeoutMs,
  });
  return {
    transport,
    calls,
    change: (value) => {
      current = value;
    },
  };
}

test("only positive confirmed actions send minimal data, without score or identity guesses", async () => {
  const state = setup();
  for (const action of ["useful", "save", "share", "favoriteProfessional"]) {
    const confirm = state.transport.prepare("issued-delivery", action);
    assert.equal(
      state.calls.length,
      ["useful", "save", "share", "favoriteProfessional"].indexOf(action),
    );
    await confirm(false);
    await confirm(true);
    await confirm(true);
  }
  assert.deepEqual(
    state.calls.map((call) => call.action),
    ["useful", "save", "share", "favoriteProfessional"],
  );
  assert.deepEqual(state.calls[0], {
    exposureId: "issued-delivery",
    action: "useful",
    visitor_id: "visitor-1",
    session_id: "session-1",
    measurement_allowed: true,
  });
});

test("missing delivery or permission never collects, even if permission is granted after prepare", async () => {
  const state = setup();
  for (const id of [null, undefined, "", "x".repeat(129)])
    await state.transport.prepare(id, "save")(true);
  state.change(null);
  const confirm = state.transport.prepare("delivery", "save");
  state.change(identity());
  await confirm(true);
  assert.equal(state.calls.length, 0);
});

test("account, permission, visitor and session changes invalidate confirmation and deferred sends", async () => {
  for (const value of [
    null,
    { ...identity(), scope: "other-account" },
    { ...identity(), visitor_id: "other" },
    { ...identity(), session_id: "other" },
  ]) {
    const state = setup();
    const confirm = state.transport.prepare("delivery", "save");
    state.change(value);
    await confirm(true);
    assert.equal(state.calls.length, 0);
    state.change(identity());
    const deferred = state.transport.prepare("delivery", "save")(true);
    state.change(value);
    await deferred;
    assert.equal(state.calls.length, 0);
  }
});

test("simultaneous retries share a pending slot; independent deliveries retain their own source", async () => {
  let finish;
  const state = setup(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    100,
  );
  const first = state.transport.prepare("first", "useful")(true);
  await tick();
  await state.transport.prepare("first", "useful")(true);
  assert.equal(state.calls.length, 1);
  finish();
  await first;
  state.change(null);
  await state.transport.prepare("second", "useful")(true);
  assert.equal(state.calls.length, 1);
});

test("failures and timeouts do not reject user actions or retry automatically", async () => {
  const failed = setup(async () => {
    throw new Error("unavailable");
  });
  await failed.transport.prepare("delivery", "share")(true);
  assert.equal(failed.calls.length, 1);
  let signal;
  const slow = setup(async (_body, current) => {
    signal = current;
    await new Promise(() => {});
  }, 10);
  await slow.transport.prepare("delivery", "share")(true);
  assert.equal(signal.aborted, true);
  assert.equal(slow.calls.length, 1);
});

test("in-flight work is bounded and timeout releases capacity", async () => {
  const state = setup(async () => new Promise(() => {}), 20);
  await Promise.all(
    Array.from({ length: 25 }, (_, i) => state.transport.prepare(`delivery-${i}`, "save")(true)),
  );
  assert.equal(state.calls.length, 20);
  await state.transport.prepare("later", "save")(true);
  assert.equal(state.calls.length, 21);
});
