import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { createFeedDeliverySession } = await import("./feed-delivery-session.ts");
const video = (id, professionalId = id) => ({
  exposureId: id,
  professionalId,
  post: { id: "same-post" },
});
function harness() {
  let result = { status: "ready", revision: 0, videos: [video("a"), video("b")] };
  const observed = new Set();
  const calls = [];
  let resumed = result;
  const request = async (action) => {
    calls.push(action);
    if (action !== "advance") resumed = structuredClone(result);
    return structuredClone(result);
  };
  const session = createFeedDeliverySession(
    {
      start: () => request("start"),
      resume: () => request("resume"),
      advance: () => request("advance"),
      getSnapshot: () => ("videos" in result ? result : null),
      getResumedSnapshot: () => ("videos" in resumed ? resumed : null),
      dispose() {},
    },
    (id) => observed.has(id),
  );
  return {
    session,
    observed,
    calls,
    result: (value) => {
      result = value;
    },
    resumed: (value) => {
      resumed = value;
    },
  };
}
test("render history keeps each real batch number across resume and short advances", async () => {
  const h = harness();
  const first = { ...video("a"), batchNumber: 1 };
  h.result({ status: "ready", revision: 0, videos: [first] });
  await h.session.start();
  h.result({ status: "ready", revision: 5, videos: [first] });
  await h.session.resume();
  assert.equal(h.session.getSnapshot().videos[0].batchNumber, 1);
  h.observed.add("a");
  h.result({ status: "ready", revision: 6, videos: [{ ...video("a2", "a"), batchNumber: 2 }] });
  await h.session.loadMore();
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.batchNumber),
    [1, 2],
  );
});

test("WhatsApp return removes contacted member without dropping other interested professionals", async () => {
  const h = harness();
  await h.session.start();
  h.result({ status: "ready", revision: 1, videos: [video("b")] });
  await h.session.resume();
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.professionalId),
    ["b"],
  );
  assert.deepEqual(h.calls, ["start", "resume"]);
});

test("an empty filtered resume still permits advancing to other professionals", async () => {
  const h = harness();
  await h.session.start();
  h.result({ status: "exhausted", revision: 0, videos: [] });
  await h.session.resume();
  assert.deepEqual(h.session.getSnapshot().videos, []);
  assert.equal(h.session.getSnapshot().hasNext, true);
  assert.equal(h.observed.size, 0);
  assert.deepEqual(h.calls, ["start", "resume"]);
  h.result({ status: "ready", revision: 1, videos: [video("c")] });
  await h.session.loadMore();
  assert.deepEqual(h.calls, ["start", "resume", "advance"]);
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.professionalId),
    ["c"],
  );
  assert.equal(h.session.getSnapshot().hasNext, true);
});

test("advance removes contacts discovered by its internal resume before appending", async () => {
  const h = harness();
  await h.session.start();
  h.observed.add("a");
  h.observed.add("b");
  h.resumed({ status: "ready", revision: 1, videos: [video("b")] });
  h.result({ status: "ready", revision: 3, videos: [video("b2", "b"), video("c")] });
  await h.session.loadMore();
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.exposureId),
    ["b", "b2", "c"],
  );
});

test("a passage received during resume wakes a previously requested continuation", async () => {
  const observed = new Set();
  const delivery = { status: "ready", revision: 0, videos: [video("a")] };
  let finishResume;
  let advances = 0;
  const session = createFeedDeliverySession(
    {
      start: async () => delivery,
      resume: () =>
        new Promise((resolve) => {
          finishResume = resolve;
        }),
      advance: async () => {
        advances += 1;
        return { status: "exhausted", revision: 2, videos: [] };
      },
      getSnapshot: () => delivery,
      getResumedSnapshot: () => delivery,
      dispose() {},
    },
    (id) => observed.has(id),
  );
  await session.start();
  await session.loadMore();
  const resuming = session.resume();
  observed.add("a");
  session.observationChanged();
  finishResume(delivery);
  await resuming;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(advances, 1);
  assert.equal(session.getSnapshot().hasNext, false);
});
test("repeated parent posts keep distinct selected videos and exposures", async () => {
  const h = harness();
  await h.session.start();
  h.observed.add("a");
  h.observed.add("b");
  h.result({ status: "ready", revision: 2, videos: [video("a2", "a")] });
  await h.session.loadMore();
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.exposureId),
    ["a", "b", "a2"],
  );
});
test("prefetch waits without polling and resumes only when all members have passed", async () => {
  const h = harness();
  await h.session.start();
  assert.deepEqual(await h.session.loadMore(), { pending: true });
  h.observed.add("a");
  h.session.observationChanged();
  assert.deepEqual(h.calls, ["start"]);
  h.observed.add("b");
  h.result({ status: "exhausted", revision: 1, videos: [] });
  h.session.observationChanged();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(h.calls, ["start", "advance"]);
  assert.equal(h.session.getSnapshot().hasNext, false);
  assert.equal(h.session.getSnapshot().videos.length, 2);
});
test("disabled initial delivery falls back; later failure does not replace the funnel with legacy content", async () => {
  const h = harness();
  h.result({ status: "unavailable" });
  await h.session.start();
  assert.equal(h.session.getSnapshot().status, "fallback");
  const active = harness();
  await active.session.start();
  active.result({ status: "unavailable" });
  await active.session.resume();
  assert.equal(active.session.getSnapshot().status, "active");
  assert.equal(active.session.getSnapshot().error, true);
});

test("confirmed analytics session retries an initial fallback once, never an active delivery", async () => {
  const h = harness();
  h.result({ status: "unavailable" });
  await h.session.start();
  h.result({ status: "ready", revision: 0, videos: [video("a")] });
  h.session.sessionReady();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(h.session.getSnapshot().status, "active");
  h.session.sessionReady();
  assert.deepEqual(h.calls, ["start", "start"]);
});

test("session confirmation arriving during the initial request is not lost", async () => {
  let finish;
  let starts = 0;
  const session = createFeedDeliverySession(
    {
      start: () => {
        starts++;
        return starts === 1
          ? new Promise((resolve) => {
              finish = resolve;
            })
          : Promise.resolve({ status: "ready", revision: 0, videos: [video("a")] });
      },
      dispose() {},
    },
    () => false,
  );
  const pending = session.start();
  session.sessionReady();
  finish({ status: "unavailable" });
  await pending;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(starts, 2);
  assert.equal(session.getSnapshot().status, "active");
});
