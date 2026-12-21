import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { closeFeedObservation } = await import("./feed-observation-client.ts");
const command = {
  stateId: "d4d27d91-3734-4cd0-af1c-751ca53311dd",
  exposureId: "a99c9c6b-ec35-4486-b83f-746b2b5c32de",
  revision: 4,
};
test("close receipt allows idempotence and forward revisions, never a stale receipt", async () => {
  for (const revision of [4, 5, 8])
    assert.deepEqual(
      await closeFeedObservation(command, async () => ({
        status: 200,
        data: { accepted: true, revision },
      })),
      { status: "closed", revision },
    );
  assert.deepEqual(
    await closeFeedObservation(command, async () => ({
      status: 200,
      data: { accepted: true, revision: 3 },
    })),
    { status: "unavailable" },
  );
});
test("invalid commands never dispatch; refused and failed requests never pretend closure", async () => {
  let sent = 0;
  for (const input of [
    { ...command, revision: -1 },
    { ...command, exposureId: "invalid" },
    { ...command, interested: false },
  ]) {
    assert.deepEqual(
      await closeFeedObservation(input, async () => {
        sent++;
      }),
      { status: "unavailable" },
    );
  }
  assert.equal(sent, 0);
  assert.deepEqual(await closeFeedObservation(command, async () => ({ status: 409, data: {} })), {
    status: "conflict",
  });
  assert.deepEqual(
    await closeFeedObservation(command, async () => ({
      status: 200,
      data: { accepted: false, revision: 5 },
    })),
    { status: "unavailable" },
  );
  assert.deepEqual(
    await closeFeedObservation(command, async () => {
      throw new Error("offline");
    }),
    { status: "unavailable" },
  );
});
