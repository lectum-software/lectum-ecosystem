import assert from "node:assert/strict";
import test from "node:test";
import {
  createPlaybackReliability,
  sendCompatibleClosure,
} from "./distribution-playback-reliability.ts";

test("missing playback, buffering and errors cannot become reliable passages", () => {
  for (const event of ["waiting", "stalled", "error"]) {
    let evidence = false;
    const player = Object.assign(new EventTarget(), { readyState: 3, error: null });
    const health = createPlaybackReliability(() => evidence);
    const detach = health.bind(player);
    assert.equal(health.read(), false);
    evidence = true;
    assert.equal(health.read(), true);
    player.dispatchEvent(new Event(event));
    assert.equal(health.read(), false);
    detach();
    health.bind(Object.assign(new EventTarget(), { readyState: 4, error: null }));
    assert.equal(health.read(), false);
  }
});
test("initial loading can recover before evidence; unfinished loading remains neutral", () => {
  let evidence = false;
  const player = Object.assign(new EventTarget(), { readyState: 1, error: null });
  const health = createPlaybackReliability(() => evidence);
  const detach = health.bind(player);
  player.dispatchEvent(new Event("waiting"));
  evidence = true;
  assert.equal(health.read(), false);
  player.readyState = 3;
  assert.equal(health.read(), true);
  detach();
  assert.equal(health.read(), true);
});
test("closure falls back only after schema rejection", async () => {
  for (const status of [200, 400, 403, 503]) {
    const bodies = [];
    const result = await sendCompatibleClosure(
      async (body) => {
        bodies.push(body);
        return new Response(null, { status: bodies.length === 1 ? status : 200 });
      },
      { exposureId: "receipt" },
      true,
    );
    assert.equal(bodies.length, status === 400 ? 2 : 1);
    assert.equal(bodies[0].playback_reliable, true);
    if (status === 400) assert.deepEqual(bodies[1], { exposureId: "receipt" });
    assert.equal(result.status, status === 400 ? 200 : status);
  }
});

test("revoked permission blocks initial submission and legacy retry", async () => {
  let permitted = true;
  let calls = 0;
  const send = async () => {
    calls++;
    permitted = false;
    return new Response(null, { status: 400 });
  };
  await sendCompatibleClosure(send, {}, true, () => permitted);
  assert.equal(calls, 1);
  await sendCompatibleClosure(send, {}, true, () => permitted);
  assert.equal(calls, 1);
});
