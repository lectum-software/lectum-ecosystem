import assert from "node:assert/strict";
import test from "node:test";
import { createObservationFinalizer } from "./distribution-observation-finalizer.ts";

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
test("closure waits for playback acknowledgement and deduplicates simultaneous finishes", async () => {
  let release;
  let calls = 0;
  const finalizer = createObservationFinalizer({
    permitted: () => true,
    settle: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
    send: async () => {
      calls++;
      return Response.json({ accepted: true });
    },
  });
  const first = finalizer.finish();
  const second = finalizer.finish();
  assert.equal(first, second);
  await tick();
  assert.equal(calls, 0);
  release(true);
  assert.equal(await first, true);
  assert.equal(await finalizer.finish(), true);
  assert.equal(calls, 1);
  finalizer.dispose();
});
test("failed measurement or changed permission never sends a closure", async () => {
  for (const mode of ["failed", "revoked", "disposed"]) {
    let permitted = true;
    let calls = 0;
    const finalizer = createObservationFinalizer({
      permitted: () => permitted,
      settle: async () => {
        if (mode === "revoked") permitted = false;
        if (mode === "disposed") finalizer.dispose();
        return mode !== "failed";
      },
      send: async () => {
        calls++;
        return Response.json({ accepted: true });
      },
    });
    assert.equal(await finalizer.finish(), false);
    assert.equal(calls, 0);
    finalizer.dispose();
  }
});
test("older servers, rejected receipts and transport failures do not loop or fabricate success", async () => {
  for (const status of [204, 400, 404, 429, 503, 200]) {
    let calls = 0;
    const finalizer = createObservationFinalizer({
      permitted: () => true,
      settle: async () => true,
      send: async () => {
        calls++;
        return status === 200 ? Response.json({ accepted: false }) : new Response(null, { status });
      },
    });
    assert.equal(await finalizer.finish(), false);
    await tick();
    assert.equal(calls, 1);
    finalizer.dispose();
  }
  const broken = createObservationFinalizer({
    permitted: () => true,
    settle: async () => true,
    send: async () => {
      throw new Error("offline");
    },
  });
  assert.equal(await broken.finish(), false);
  broken.dispose();
});
test("revocation during a response does not acknowledge another identity", async () => {
  let permitted = true;
  const finalizer = createObservationFinalizer({
    permitted: () => permitted,
    settle: async () => true,
    send: async () => {
      permitted = false;
      return Response.json({ accepted: true });
    },
  });
  assert.equal(await finalizer.finish(), false);
  finalizer.dispose();
});
