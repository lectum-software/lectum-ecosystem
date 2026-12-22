import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { createFeedDeliverySession } = await import("./feed-delivery-session.ts");
const { createFeedFlowController } = await import("./feed-flow-controller.ts");
const video = (id, professionalId = id) => ({
  exposureId: id,
  professionalId,
  post: { id: "same-post", community: { id: "theme" }, author: { id: professionalId } },
});

test("presentation stays in its own slot and obeys professional exclusions without a fake theme", async () => {
  const h = harness();
  const intro = {
    exposureId: "intro",
    professionalId: "a",
    kind: "presentation",
    postId: null,
    replyId: null,
    mediaId: null,
    presentation: { profileId: "profile-a", mediaUrl: "/intro", bio: "", author: { id: "a" } },
  };
  h.result({ status: "ready", revision: 0, videos: [intro, video("b")] });
  await h.session.start();
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.exposureId),
    ["intro", "b"],
  );
  h.session.setExclusions({ professionalIds: [], communityIds: ["theme"] }, true);
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.exposureId),
    ["intro"],
  );
  h.session.setExclusions({ professionalIds: ["a"], communityIds: ["theme"] }, true);
  assert.deepEqual(h.session.getSnapshot().videos, []);
  assert.equal(h.observed.size, 0);
});
test("confirmed exclusions prune older batches and avatars without inventing observations", async () => {
  const h = harness();
  await h.session.start();
  h.observed.add("a");
  h.observed.add("b");
  const latest = video("c");
  latest.post.other_professional_reply_authors = [{ id: "a" }, { id: "d" }];
  h.result({ status: "ready", revision: 1, videos: [latest] });
  await h.session.loadMore();
  assert.equal(h.session.getSnapshot().videos.length, 3);
  const calls = [...h.calls];
  assert.equal(h.session.setExclusions({ professionalIds: ["a"], communityIds: [] }, true), true);
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.exposureId),
    ["b", "c"],
  );
  assert.deepEqual(h.session.getSnapshot().videos[1].post.other_professional_reply_authors, [
    { id: "d" },
  ]);
  assert.deepEqual(latest.post.other_professional_reply_authors, [{ id: "a" }, { id: "d" }]);
  assert.deepEqual(h.calls, calls);
  assert.equal(h.observed.has("c"), false);
  const revision = h.session.getSnapshot().revision;
  assert.equal(
    h.session.setExclusions({ professionalIds: ["a", "a"], communityIds: [] }, true),
    false,
  );
  assert.equal(h.session.getSnapshot().revision, revision);
});

test("hidden current members do not require a fabricated passage to resume discovery", async () => {
  const h = harness();
  await h.session.start();
  h.session.setExclusions({ professionalIds: ["a", "b"], communityIds: [] }, true);
  h.resumed({ status: "exhausted", revision: 0, videos: [] });
  h.result({ status: "ready", revision: 1, videos: [video("c")] });
  await h.session.loadMore();
  assert.deepEqual(h.calls, ["start", "advance"]);
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.professionalId),
    ["c"],
  );
  assert.equal(h.observed.size, 0);
});

test("an in-flight response cannot reintroduce a newly hidden professional", async () => {
  let release;
  const session = createFeedDeliverySession(
    {
      start: () =>
        new Promise((resolve) => {
          release = resolve;
        }),
      dispose() {},
    },
    () => false,
  );
  const pending = session.start();
  session.setExclusions({ professionalIds: ["a"], communityIds: [] }, true);
  release({ status: "ready", revision: 0, videos: [video("a"), video("b")] });
  await pending;
  assert.deepEqual(
    session.getSnapshot().videos.map((v) => v.professionalId),
    ["b"],
  );
});

test("hiding one theme does not remove the same professional's history in another theme", async () => {
  const h = harness();
  const first = video("a");
  first.post.community.id = "keep";
  h.result({ status: "ready", revision: 0, videos: [first] });
  await h.session.start();
  h.observed.add("a");
  h.result({ status: "ready", revision: 1, videos: [video("a2", "a")] });
  await h.session.loadMore();
  h.session.setExclusions({ professionalIds: [], communityIds: ["theme"] }, true);
  h.result({ status: "exhausted", revision: 1, videos: [] });
  await h.session.resume();
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.exposureId),
    ["a"],
  );
});

test("theme exclusions are home-only and restoration reopens an exhausted delivery", async () => {
  const h = harness();
  await h.session.start();
  assert.equal(
    h.session.setExclusions({ professionalIds: [], communityIds: ["theme"] }, false),
    false,
  );
  assert.equal(h.session.getSnapshot().videos.length, 2);
  h.session.setExclusions({ professionalIds: [], communityIds: ["theme"] }, true);
  assert.equal(h.session.getSnapshot().videos.length, 0);
  h.resumed({ status: "exhausted", revision: 0, videos: [] });
  h.result({ status: "exhausted", revision: 1, videos: [] });
  await h.session.loadMore();
  assert.equal(h.session.getSnapshot().hasNext, false);
  h.session.setExclusions({ professionalIds: [], communityIds: [] }, true);
  assert.equal(h.session.getSnapshot().hasNext, true);
  h.result({ status: "ready", revision: 2, videos: [video("c")] });
  await h.session.resume();
  assert.deepEqual(
    h.session.getSnapshot().videos.map((v) => v.professionalId),
    ["c"],
  );
  h.session.dispose();
  assert.equal(h.session.setExclusions({ professionalIds: ["c"], communityIds: [] }, true), false);
});
for (const disabledAt of ["resume", "advance"]) {
  test(`server disabled on ${disabledAt} clears accumulated delivery without retrying`, async () => {
    let disable = false;
    let revision = 0;
    const calls = [];
    const controller = createFeedFlowController({
      stateId: "state",
      context: { surface: "home" },
      owner: () => "owner",
      observed: () => true,
      client: {
        request: async (command) => {
          calls.push(command.action);
          if (disable && command.action === disabledAt) return { status: "disabled" };
          if (command.action === "advance") revision++;
          return { status: "ready", stateId: "state", revision, videos: [video(`v${revision}`)] };
        },
      },
    });
    const session = createFeedDeliverySession(controller, () => true);
    await session.start();
    await session.loadMore();
    assert.equal(session.getSnapshot().videos.length, 2);
    disable = true;
    if (disabledAt === "resume") await session.resume();
    else await session.loadMore();
    const snapshot = session.getSnapshot();
    assert.equal(snapshot.status, "fallback");
    assert.deepEqual(snapshot.videos, []);
    assert.equal(snapshot.hasNext, false);
    assert.equal(snapshot.loadingMore, false);
    assert.equal(snapshot.error, false);
    assert.equal(controller.getSnapshot(), null);
    assert.equal(controller.getResumedSnapshot(), null);
    const count = calls.length;
    session.observationChanged();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(calls.length, count);
    session.dispose();
  });
}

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
