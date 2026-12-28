import assert from "node:assert/strict";
import test from "node:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import {
  hiddenProfessionalMutation,
  hiddenProfessionalsKey,
  hiddenProfessionalsQuery,
} from "./hidden-professionals-state.ts";

function setup(t) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: 0 }, mutations: { gcTime: 0 } },
  });
  t.after(() => client.clear());
  let owner = "account-a";
  const gateway = {
    currentUserId: () => owner,
    read: async () => ({ professionalIds: [] }),
    save: async (input) => input,
  };
  const mutate = (input, id = "account-a") =>
    new MutationObserver(client, hiddenProfessionalMutation(id, client, gateway)).mutate(input);
  return {
    client,
    gateway,
    mutate,
    switchAccount: (id) => {
      owner = id;
    },
  };
}

test("same-account reads share one in-flight query; other accounts have separate keys", async (t) => {
  const { client, gateway, switchAccount } = setup(t);
  let calls = 0;
  gateway.read = async () => {
    calls++;
    return { professionalIds: ["p", "p"] };
  };
  const options = hiddenProfessionalsQuery("account-a", gateway);
  const [first, second] = await Promise.all([
    client.fetchQuery(options),
    client.fetchQuery(options),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(first, { professionalIds: ["p"] });
  assert.deepEqual(second, first);
  switchAccount("account-b");
  gateway.read = async () => ({ professionalIds: ["other"] });
  await client.fetchQuery(hiddenProfessionalsQuery("account-b", gateway));
  assert.deepEqual(client.getQueryData(hiddenProfessionalsKey("account-a")), first);
  assert.deepEqual(client.getQueryData(hiddenProfessionalsKey("account-b")), {
    professionalIds: ["other"],
  });
});

test("an unavailable or malformed response is not an empty successful preference", async (t) => {
  const { client, gateway } = setup(t);
  for (const response of [undefined, {}, { professionalIds: [null] }]) {
    gateway.read = async () => response;
    await assert.rejects(client.fetchQuery(hiddenProfessionalsQuery("account-a", gateway)));
    assert.equal(client.getQueryData(hiddenProfessionalsKey("account-a")), undefined);
  }
});

test("hide and restore across surfaces are serialized and preserve other choices", async (t) => {
  const { client, gateway, mutate } = setup(t);
  const key = hiddenProfessionalsKey("account-a");
  client.setQueryData(key, { professionalIds: ["existing"] });
  const calls = [];
  let release;
  const started = Promise.withResolvers();
  gateway.save = async (input) => {
    calls.push(input);
    if (calls.length === 1) {
      const pending = new Promise((resolve) => {
        release = resolve;
      });
      started.resolve();
      await pending;
    }
    return input;
  };
  const first = mutate({ professionalId: "p", hidden: true });
  await started.promise;
  const second = mutate({ professionalId: "q", hidden: true });
  const third = mutate({ professionalId: "p", hidden: false });
  assert.deepEqual(client.getQueryData(key), { professionalIds: ["existing"] });
  assert.equal(calls.length, 1);
  release();
  await Promise.all([first, second, third]);
  assert.deepEqual(
    calls.map((entry) => entry.professionalId),
    ["p", "q", "p"],
  );
  assert.deepEqual(client.getQueryData(key), { professionalIds: ["existing", "q"] });
});

test("failure or mismatched acknowledgment cannot change the cached choice", async (t) => {
  const { client, gateway, mutate } = setup(t);
  const key = hiddenProfessionalsKey("account-a");
  client.setQueryData(key, { professionalIds: ["existing"] });
  gateway.save = async () => {
    throw new Error("offline");
  };
  await assert.rejects(mutate({ professionalId: "p", hidden: true }));
  gateway.save = async () => ({ professionalId: "another", hidden: true });
  await assert.rejects(mutate({ professionalId: "p", hidden: true }));
  assert.deepEqual(client.getQueryData(key), { professionalIds: ["existing"] });
  assert.equal(client.getQueryState(key).isInvalidated, true);
});

test("save without an existing list never fabricates a complete list", async (t) => {
  const { client, mutate } = setup(t);
  await mutate({ professionalId: "p", hidden: true });
  assert.equal(client.getQueryData(hiddenProfessionalsKey("account-a")), undefined);
});

test("additive response fields are tolerated without accepting extra request fields", async (t) => {
  const { gateway, mutate } = setup(t);
  gateway.save = async (input) => ({ ...input, revision: 2 });
  assert.deepEqual(await mutate({ professionalId: "p", hidden: true }), {
    professionalId: "p",
    hidden: true,
  });
  await assert.rejects(mutate({ professionalId: "p", hidden: true, revision: 2 }));
});

test("a stale in-flight read cannot overwrite a confirmed hide", async (t) => {
  const { client, gateway, mutate } = setup(t);
  const key = hiddenProfessionalsKey("account-a");
  client.setQueryData(key, { professionalIds: ["existing"] });
  const pending = Promise.withResolvers();
  let signal;
  gateway.read = async (requestSignal) => {
    signal = requestSignal;
    return pending.promise;
  };
  const read = client.fetchQuery({
    ...hiddenProfessionalsQuery("account-a", gateway),
    staleTime: 0,
  });
  const outcome = read.catch((error) => error);
  await mutate({ professionalId: "p", hidden: true });
  assert.equal(signal.aborted, true);
  pending.resolve({ professionalIds: ["existing"] });
  await outcome;
  assert.deepEqual(client.getQueryData(key), { professionalIds: ["existing", "p"] });
});

test("a late read after account switch cannot hydrate either account", async (t) => {
  const { client, gateway, switchAccount } = setup(t);
  gateway.read = async () => {
    switchAccount("account-b");
    return { professionalIds: ["private"] };
  };
  await assert.rejects(client.fetchQuery(hiddenProfessionalsQuery("account-a", gateway)));
  assert.equal(client.getQueryData(hiddenProfessionalsKey("account-a")), undefined);
  assert.equal(client.getQueryData(hiddenProfessionalsKey("account-b")), undefined);
});

test("queued writes cannot dispatch after logout; late acknowledgment clears old cache", async (t) => {
  const { client, gateway, mutate, switchAccount } = setup(t);
  const key = hiddenProfessionalsKey("account-a");
  client.setQueryData(key, { professionalIds: ["existing"] });
  let calls = 0;
  gateway.save = async (input) => {
    calls++;
    switchAccount(null);
    return input;
  };
  const outcomes = await Promise.allSettled([
    mutate({ professionalId: "p", hidden: true }),
    mutate({ professionalId: "q", hidden: true }),
  ]);
  assert.ok(outcomes.every((result) => result.status === "rejected"));
  assert.equal(calls, 1);
  assert.equal(client.getQueryData(key), undefined);
});

test("guard supplied to transport rejects identity changes before actual dispatch", async (t) => {
  const { gateway, mutate, switchAccount } = setup(t);
  let dispatched = false;
  gateway.save = async (input, assertOwner) => {
    switchAccount("account-b");
    assertOwner();
    dispatched = true;
    return input;
  };
  await assert.rejects(mutate({ professionalId: "p", hidden: true }));
  assert.equal(dispatched, false);
});

test("anonymous identity and extra input fields are rejected before transport", async (t) => {
  const { gateway, mutate, switchAccount } = setup(t);
  let calls = 0;
  gateway.save = async (input) => {
    calls++;
    return input;
  };
  await assert.rejects(mutate({ professionalId: "p", hidden: true, owner: "account-b" }));
  switchAccount(null);
  await assert.rejects(mutate({ professionalId: "p", hidden: true }, ""));
  assert.equal(calls, 0);
});
