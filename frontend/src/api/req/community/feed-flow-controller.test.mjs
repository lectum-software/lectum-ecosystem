import "../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { createFeedFlowController } = await import("./feed-flow-controller.ts");
test("predecessor is sent only on start, never on resume or advance", async () => {
  const commands = [];
  const controller = createFeedFlowController({
    stateId: "new-state",
    previousStateId: "old-state",
    context: { surface: "home" },
    owner: () => "owner",
    client: {
      request: async (command) => {
        commands.push(command);
        return { status: "exhausted", stateId: "new-state", revision: 0, videos: [] };
      },
    },
  });
  await controller.start();
  await controller.resume();
  await controller.advance();
  assert.equal(commands[0].previousStateId, "old-state");
  assert.ok(commands.slice(1).every((command) => !("previousStateId" in command)));
  controller.dispose();
});
for (const action of ["resume", "advance"]) {
  test(`disabled ${action} discards both snapshots`, async () => {
    let disabled = false;
    const controller = createFeedFlowController({
      stateId: "state",
      context: { surface: "home" },
      owner: () => "owner",
      client: {
        request: async (command) =>
          disabled && command.action === action
            ? { status: "disabled" }
            : { status: "ready", stateId: "state", revision: 0, videos: [{ exposureId: "a" }] },
      },
    });
    await controller.start();
    assert.equal(controller.isDisabled(), false);
    assert.ok(controller.getSnapshot());
    assert.ok(controller.getResumedSnapshot());
    disabled = true;
    assert.deepEqual(await controller[action](), { status: "disabled" });
    assert.equal(controller.isDisabled(), true);
    assert.equal(controller.getSnapshot(), null);
    assert.equal(controller.getResumedSnapshot(), null);
  });
}

test("advance closes observed videos sequentially before using the latest revision", async () => {
  const calls = [];
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => "owner",
    observed: () => true,
    client: {
      request: async (command) => {
        calls.push(command);
        return {
          status: "ready",
          stateId: "state",
          revision: 4,
          videos: [{ exposureId: "a" }, { exposureId: "b" }],
        };
      },
      close: async (command) => {
        calls.push(command);
        return { status: "closed", revision: command.revision + 1 };
      },
    },
  });
  await controller.advance();
  assert.deepEqual(
    calls.map((c) => c.action ?? c.exposureId),
    ["resume", "a", "b", "advance"],
  );
  assert.deepEqual(
    calls.slice(1).map((c) => c.revision),
    [4, 5, 6],
  );
});
for (const status of ["conflict", "unavailable"]) {
  test(`failed observation closure (${status}) never advances`, async () => {
    const calls = [];
    const controller = createFeedFlowController({
      stateId: "state",
      context: { surface: "home" },
      owner: () => "owner",
      observed: () => true,
      client: {
        request: async (command) => {
          calls.push(command.action);
          return { status: "ready", stateId: "state", revision: 4, videos: [{ exposureId: "a" }] };
        },
        close: async () => ({ status }),
      },
    });
    assert.deepEqual(await controller.advance(), { status });
    assert.deepEqual(calls, ["resume"]);
  });
}
test("prefetch cannot close a video that the visitor has not passed", async () => {
  let closes = 0;
  const calls = [];
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => "owner",
    observed: () => false,
    client: {
      request: async (command) => {
        calls.push(command.action);
        return { status: "ready", stateId: "state", revision: 4, videos: [{ exposureId: "a" }] };
      },
      close: async () => {
        closes++;
        return { status: "closed", revision: 5 };
      },
    },
  });
  assert.deepEqual(await controller.advance(), { status: "pending" });
  assert.equal(closes, 0);
  assert.deepEqual(calls, ["resume"]);
});
test("pending advance retains the refreshed batch without polling", async () => {
  const calls = [];
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => "owner",
    client: {
      request: async (command) => {
        calls.push(command.action);
        return command.action === "advance"
          ? { status: "pending" }
          : {
              status: "ready",
              stateId: "state",
              revision: 4,
              videos: [{ exposureId: "remaining" }],
            };
      },
    },
  });
  assert.deepEqual(await controller.advance(), { status: "pending" });
  assert.deepEqual(controller.getSnapshot().videos, [{ exposureId: "remaining" }]);
  assert.deepEqual(calls, ["resume", "advance"]);
});
test("identity change during resume prevents the subsequent advance", async () => {
  let owner = "first";
  let calls = 0;
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => owner,
    client: {
      request: async () => {
        calls++;
        owner = "second";
        return { status: "ready", stateId: "state", revision: 0, videos: [] };
      },
    },
  });
  assert.deepEqual(await controller.advance(), { status: "unavailable" });
  assert.equal(controller.getSnapshot(), null);
  assert.equal(calls, 1);
});
function harness() {
  let owner = "account:permission:visitor:session";
  let response = { status: "ready", stateId: "state", revision: 0, videos: [{ exposureId: "a" }] };
  const calls = [];
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => owner,
    client: {
      request: async (command) => {
        calls.push(command);
        return structuredClone(response);
      },
    },
  });
  return {
    controller,
    calls,
    setOwner: (value) => {
      owner = value;
    },
    setResponse: (value) => {
      response = value;
    },
  };
}
test("resume replaces the current delivery, not the entire visitor funnel", async () => {
  const h = harness();
  await h.controller.start();
  h.setResponse({ status: "ready", stateId: "state", revision: 2, videos: [{ exposureId: "b" }] });
  await h.controller.resume();
  assert.deepEqual(h.controller.getSnapshot().videos, [{ exposureId: "b" }]);
  const snapshot = h.controller.getSnapshot();
  snapshot.videos.length = 0;
  assert.equal(h.controller.getSnapshot().videos.length, 1);
});
test("advance uses the revision returned by resume after observation closure", async () => {
  const h = harness();
  await h.controller.start();
  h.setResponse({ status: "ready", stateId: "state", revision: 5, videos: [{ exposureId: "b" }] });
  await h.controller.advance();
  assert.deepEqual(
    h.calls.map((c) => c.action),
    ["start", "resume", "advance"],
  );
  assert.equal(h.calls[2].revision, 5);
});
for (const status of ["pending", "conflict", "unavailable"]) {
  test(`resume ${status} does not automatically advance or retry`, async () => {
    const h = harness();
    await h.controller.start();
    h.setResponse(
      status === "exhausted" ? { status, stateId: "state", revision: 3, videos: [] } : { status },
    );
    assert.equal((await h.controller.advance()).status, status);
    assert.equal(h.calls.length, 2);
    assert.equal(
      h.controller.getSnapshot()?.videos.length ?? null,
      status === "unavailable" ? null : status === "exhausted" ? 0 : 1,
    );
  });
}
test("an empty current batch can advance to other eligible professionals", async () => {
  const h = harness();
  h.setResponse({ status: "exhausted", stateId: "state", revision: 3, videos: [] });
  await h.controller.advance();
  assert.deepEqual(
    h.calls.map((c) => c.action),
    ["resume", "advance"],
  );
  assert.equal(h.calls[1].revision, 3);
});
test("ownership changes permanently invalidate the old controller and its snapshot", async () => {
  const h = harness();
  await h.controller.start();
  h.setOwner(null);
  assert.equal(h.controller.getSnapshot(), null);
  h.setOwner("account:permission:visitor:session");
  assert.equal((await h.controller.resume()).status, "unavailable");
  assert.equal(h.calls.length, 1);
});
test("feed and reels cannot dispatch concurrent transitions; disposal drops late responses", async () => {
  let resolve;
  let signal;
  let calls = 0;
  const controller = createFeedFlowController({
    stateId: "state",
    context: { surface: "home" },
    owner: () => "owner",
    client: {
      request: (_command, received) => {
        calls++;
        signal = received;
        return new Promise((done) => {
          resolve = done;
        });
      },
    },
  });
  const pending = controller.start();
  assert.deepEqual(await controller.advance(), { status: "pending" });
  controller.dispose();
  assert.equal(signal.aborted, true);
  resolve({ status: "ready", stateId: "state", revision: 0, videos: [] });
  assert.deepEqual(await pending, { status: "unavailable" });
  assert.equal(controller.getSnapshot(), null);
  assert.equal(calls, 1);
});
