import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const { createFeedFlowController } = await import("./feed-flow-controller.ts");
const { createFeedDeliverySession } = await import("./feed-delivery-session.ts");
const { feedFlowResponseSchema } = await import("./feed-flow-contract.ts");
const { withLoadedVideoMemory } = await import("./feed-flow-client.ts");
const item = (id, professionalId = "pro") => ({
  exposureId: id,
  professionalId,
  post: { id, community: { id: "theme" }, author: { id: professionalId } },
});
const retirement = (exposureId) => ({ type: "retireVideo", exposureId, reason: "recent_memory" });
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("TASK489 protected second player keeps its slot when the first is refreshed", async () => {
  const first = item("first", "first-pro");
  const active = item("active", "active-pro");
  let resumed = false;
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => "owner",
    protected: (id) => id === "active",
    client: {
      request: async () => ({
        status: "ready",
        stateId: "state",
        revision: 0,
        videos: resumed ? [first] : [first, active],
        changes: resumed ? [retirement("active")] : [],
      }),
    },
  });
  const session = createFeedDeliverySession(controller, () => false);
  await session.start();
  resumed = true;
  await session.resume();
  assert.deepEqual(
    session.getSnapshot().videos.map((video) => video.exposureId),
    ["first", "active"],
  );
  session.dispose();
});

test("TASK489 new client negotiates with old backend only after strict rejection", async () => {
  const bodies = [];
  const send = withLoadedVideoMemory(async (body) => {
    bodies.push(body);
    return { status: body.loadedVideoMemory ? 400 : 200, data: null };
  });
  const signal = new AbortController().signal;
  const command = { action: "resume", stateId: "state" };
  await send(command, signal, () => {});
  await send(command, signal, () => {});
  assert.deepEqual(bodies, [{ ...command, loadedVideoMemory: "v1" }, command, command]);
  let calls = 0;
  const unavailable = withLoadedVideoMemory(async () => {
    calls++;
    return { status: 503, data: null };
  });
  await unavailable(command, signal, () => {});
  assert.equal(calls, 1, "network failure must not cause a second transition");
  const canceled = withLoadedVideoMemory(async () => ({ status: 400, data: null }));
  await assert.rejects(
    canceled(command, signal, () => {
      throw Error("owner changed");
    }),
  );
});

test("TASK489 additive schema accepts legacy and rejects invalid retirement", () => {
  const old = { status: "exhausted", stateId: randomUUID(), revision: 0, videos: [] };
  assert.equal(feedFlowResponseSchema.safeParse(old).success, true);
  assert.equal(
    feedFlowResponseSchema.safeParse({ ...old, changes: [retirement(randomUUID())] }).success,
    true,
  );
  assert.equal(
    feedFlowResponseSchema.safeParse({
      ...old,
      changes: [{ type: "contactedPro", professionalId: "pro" }],
    }).success,
    true,
  );
  assert.equal(
    feedFlowResponseSchema.safeParse({ ...old, changes: [retirement("invalid")] }).success,
    false,
  );
});

for (const kind of ["original", "response", "presentation"]) {
  test(`TASK489 ${kind}: retirement preserves older professional history and never closes active playback`, async () => {
    const ids = ["old", "current", "next"];
    const videos = ids.map((id) => ({ ...item(id), kind }));
    const watched = new Set(["old"]);
    const protectedIds = new Set();
    const calls = [];
    let index = 0;
    let retire = false;
    const delivery = () => ({
      status: retire ? "exhausted" : "ready",
      stateId: "state",
      revision: index,
      videos: retire ? [] : [videos[index]],
      changes: retire ? [retirement("current")] : [],
    });
    const controller = createFeedFlowController({
      stateId: "state",
      context: { surface: "home" },
      owner: () => "owner",
      observed: (id) => watched.has(id),
      protected: (id) => protectedIds.has(id),
      client: {
        request: async ({ action }) => {
          calls.push(action);
          if (action === "advance") {
            index++;
            retire = false;
          }
          return delivery();
        },
        close: async ({ exposureId, revision }) => {
          calls.push(`close:${exposureId}`);
          return { status: "closed", revision };
        },
      },
    });
    const session = createFeedDeliverySession(controller, (id) => watched.has(id));
    await session.start();
    await session.loadMore();
    assert.deepEqual(
      session.getSnapshot().videos.map((v) => v.exposureId),
      ["old", "current"],
    );
    protectedIds.add("current");
    retire = true;
    await session.resume();
    assert.deepEqual(
      session.getSnapshot().videos.map((v) => v.exposureId),
      ["old", "current"],
    );
    assert.equal((await session.loadMore()).pending, true);
    assert.equal((await controller.advance()).status, "pending");
    assert.equal(calls.includes("close:current"), false);
    protectedIds.clear();
    session.observationChanged();
    await tick();
    assert.deepEqual(
      session.getSnapshot().videos.map((v) => v.exposureId),
      ["old", "next"],
    );
    assert.equal(watched.has("current"), false);
    assert.equal(calls.includes("close:current"), false);
    session.dispose();
  });
}

test("TASK489 pending prefetch resumes once after external retirement without fake observation", async () => {
  const calls = [];
  let retired = false;
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => "owner",
    observed: () => false,
    client: {
      request: async ({ action }) => {
        calls.push(action);
        return action === "advance"
          ? { status: "ready", stateId: "state", revision: 1, videos: [item("next")], changes: [] }
          : {
              status: retired ? "exhausted" : "ready",
              stateId: "state",
              revision: 0,
              videos: retired ? [] : [item("current")],
              changes: retired ? [retirement("current")] : [],
            };
      },
      close: async () => {
        assert.fail("Retirement must not close an observation");
      },
    },
  });
  const session = createFeedDeliverySession(controller, () => false);
  await session.start();
  assert.equal((await session.loadMore()).pending, true);
  retired = true;
  await session.resume();
  await tick();
  assert.deepEqual(calls, ["start", "resume", "resume", "advance"]);
  assert.deepEqual(
    session.getSnapshot().videos.map((v) => v.exposureId),
    ["next"],
  );
  session.dispose();
});
