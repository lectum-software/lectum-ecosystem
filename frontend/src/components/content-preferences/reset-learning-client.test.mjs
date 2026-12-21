import "../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { createLearningResetClient } = await import("./reset-learning-client.ts");
const account = () => ({ owner: "u:a", token: "local-test", body: {} });

test("only a real accepted response publishes reset for the captured owner", async () => {
  for (const response of [
    { status: 200, data: { accepted: true } },
    { status: 503, data: { accepted: true } },
    { status: 200, data: { accepted: false } },
    { status: 200, data: {} },
    { status: 204, data: null },
  ]) {
    const confirmed = [];
    const reset = createLearningResetClient({
      identity: account,
      send: async (body, _, guard) => {
        guard();
        assert.deepEqual(body, {});
        return response;
      },
      confirmed: (owner) => confirmed.push(owner),
    });
    if (response.status === 200 && response.data?.accepted === true) {
      await reset();
      assert.deepEqual(confirmed, ["u:a"]);
    } else {
      await assert.rejects(reset());
      assert.deepEqual(confirmed, []);
    }
  }
});

test("missing guest proof never sends; guest proof is not replaced by a new identity", async () => {
  let sent = 0;
  let identity = null;
  const reset = createLearningResetClient({
    identity: () => identity,
    send: async (body) => {
      sent++;
      assert.deepEqual(body, { visitor_id: "visitor-old", session_id: "session-old" });
      return { status: 200, data: { accepted: true } };
    },
    confirmed() {},
  });
  await assert.rejects(reset());
  assert.equal(sent, 0);
  identity = {
    owner: "v:visitor-old",
    token: null,
    body: { visitor_id: "visitor-old", session_id: "session-old" },
  };
  await reset();
  assert.equal(sent, 1);
});

test("duplicate clicks, late account changes and hung transports cannot confirm", async () => {
  let owner = account();
  let release;
  let confirmed = 0;
  const reset = createLearningResetClient({
    identity: () => owner,
    send: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
    confirmed: () => confirmed++,
  });
  const pending = reset();
  await Promise.resolve();
  await assert.rejects(reset());
  owner = { owner: "u:b", token: "local-b", body: {} };
  release({ status: 200, data: { accepted: true } });
  await assert.rejects(pending);
  assert.equal(confirmed, 0);
  let signal;
  const timeout = createLearningResetClient({
    identity: account,
    timeoutMs: 10,
    send: (_, next) => {
      signal = next;
      return new Promise(() => {});
    },
    confirmed: () => confirmed++,
  });
  await assert.rejects(timeout());
  assert.equal(signal.aborted, true);
  assert.equal(confirmed, 0);
});

test("a transport error releases the lock for an explicit retry", async () => {
  let attempts = 0;
  let confirmed = 0;
  const reset = createLearningResetClient({
    identity: account,
    send: async () => {
      if (++attempts === 1) throw Error("offline");
      return { status: 200, data: { accepted: true } };
    },
    confirmed: () => confirmed++,
  });
  await assert.rejects(reset());
  await reset();
  assert.equal(confirmed, 1);
});
