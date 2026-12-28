import "./register-source-modules.mjs";
import assert from "node:assert/strict";

const { createFeedFlowClient } = await import("../src/api/req/community/feed-flow-client.ts");
const { createFeedFlowController } = await import(
  "../src/api/req/community/feed-flow-controller.ts"
);
let input = "";
for await (const chunk of process.stdin) input += chunk;
const { origin, token, deviceId, visitorId, sessionId, stateId } = JSON.parse(input);
assert.equal(new URL(origin).hostname, "127.0.0.1");
let owner = { scope: "fixture-account", visitor_id: visitorId, session_id: sessionId };
let calls = 0;
const client = createFeedFlowClient({
  identity: () => owner,
  send: async (body, signal, assertCurrent) => {
    assertCurrent();
    calls++;
    const response = await fetch(`${origin}/feed`, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        authorization: `Bearer ${token}`,
        "x-device": deviceId,
      },
      body: JSON.stringify(body),
    });
    assert.equal(response.headers.get("cache-control"), "no-store");
    return { status: response.status, data: await response.json() };
  },
});
const command = { stateId, context: { surface: "home" } };
const resumed = await client.request({ ...command, action: "resume" });
assert.equal(resumed.status, "ready");
assert.equal(resumed.videos.length, 2);
assert.deepEqual(
  resumed.videos.map((item) => item.kind),
  ["original", "response"],
);
const started = await client.request({ ...command, action: "start" });
assert.deepEqual(started, resumed);
const conflict = await client.request({
  ...command,
  action: "advance",
  revision: resumed.revision + 10,
});
assert.deepEqual(conflict, { status: "conflict" });
const controller = createFeedFlowController({
  ...command,
  client,
  owner: () => (owner ? JSON.stringify(owner) : null),
});
assert.deepEqual(await controller.resume(), resumed);
assert.deepEqual(controller.getSnapshot(), resumed);
owner = null;
assert.equal(controller.getSnapshot(), null);
assert.deepEqual(await client.request({ ...command, action: "resume" }), { status: "unavailable" });
assert.equal(calls, 4);
console.log(
  "Frontend real: resume/start preserve public content; stale advance conflicts; revoked permission sends nothing.",
);
