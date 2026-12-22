import assert from "node:assert/strict";
import test from "node:test";
import { createDistributionContactTransport } from "./distribution-contact-transport.ts";

const identity = () => ({
  scope: "guest:permission-1",
  visitor_id: "visitor-1",
  session_id: "session-1",
});
const tick = () => new Promise((resolve) => setImmediate(resolve));
function setup(send = async () => {}, timeoutMs = 50) {
  let current = identity();
  const calls = [];
  let sequence = 0;
  const transport = createDistributionContactTransport({
    context: () => current,
    uuid: () => `event-${++sequence}`,
    send: async (body, signal) => {
      calls.push(body);
      await send(body, signal);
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

test("explicit entry sends minimal origin once while pending; never a browser-authored video or timestamp", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let finish;
  const state = setup(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  state.transport.profileEntry("professional", "issued-exposure");
  state.transport.profileEntry("professional", "issued-exposure");
  assert.equal(state.calls.length, 0);
  await tick();
  assert.deepEqual(state.calls, [
    {
      eventId: "event-1",
      exposureId: "issued-exposure",
      visitor_id: "visitor-1",
      session_id: "session-1",
      measurement_allowed: true,
    },
  ]);
  let resolved = false;
  const contact = state.transport
    .contact("professional", true, { fromProfile: true })
    .then((value) => {
      resolved = true;
      return value;
    });
  await tick();
  assert.equal(resolved, false);
  finish();
  assert.deepEqual(await contact, { distribution_from_profile: true });
});

test("direct contact preserves only its own exposure; unconfirmed, ambiguous and absent origins remain empty", async () => {
  const { transport } = setup();
  assert.deepEqual(await transport.contact("p", true, { exposureId: "direct" }), {
    distribution_exposure_id: "direct",
  });
  for (const [confirmed, source] of [
    [false, { exposureId: "direct" }],
    [false, { fromProfile: true }],
    [true, {}],
    [true, { exposureId: "direct", fromProfile: true }],
    [true, { exposureId: "x".repeat(129) }],
  ])
    assert.deepEqual(await transport.contact("p", confirmed, source), {});
});

test("no permission or delivery means no collection, including revocation before send", async () => {
  const state = setup();
  state.change(null);
  state.transport.profileEntry("p", "exposure");
  assert.deepEqual(await state.transport.contact("p", true, { fromProfile: true }), {});
  state.change(identity());
  state.transport.profileEntry("p");
  state.transport.profileEntry("p", "x".repeat(129));
  state.transport.profileEntry("p", "exposure");
  state.change(null);
  await tick();
  assert.equal(state.calls.length, 0);
});

test("permission, account and visitor changes during navigation invalidate attribution", async () => {
  for (const next of [
    null,
    { ...identity(), scope: "account:permission" },
    { ...identity(), visitor_id: "other" },
    { ...identity(), session_id: "other" },
  ]) {
    let finish;
    const state = setup(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    state.transport.profileEntry("p", "exposure");
    await tick();
    const contact = state.transport.contact("p", true, { fromProfile: true });
    state.change(next);
    finish();
    assert.deepEqual(await contact, {});
  }
});

test("failed, disabled and incompatible endpoints cannot prevent contact", async () => {
  for (const response of [
    () => {
      throw new Error("offline");
    },
    () => new Response(null, { status: 204 }),
    () => new Response(null, { status: 404 }),
  ]) {
    const state = setup(response);
    state.transport.profileEntry("p", "exposure");
    assert.deepEqual(await state.transport.contact("p", true, { fromProfile: true }), {
      distribution_from_profile: true,
    });
    assert.equal(state.calls.length, 1);
  }
});

test("a hung request is bounded and aborted; other professionals never wait", async () => {
  let signal;
  const state = setup((_body, incoming) => {
    signal = incoming;
    return new Promise(() => {});
  }, 20);
  state.transport.profileEntry("p", "exposure");
  await tick();
  assert.deepEqual(await state.transport.contact("other", true, { fromProfile: true }), {
    distribution_from_profile: true,
  });
  assert.equal(signal.aborted, false);
  assert.deepEqual(await state.transport.contact("p", true, { fromProfile: true }), {
    distribution_from_profile: true,
  });
  assert.equal(signal.aborted, true);
  assert.equal(state.calls.length, 1);
});
