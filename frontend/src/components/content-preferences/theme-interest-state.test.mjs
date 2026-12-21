import assert from "node:assert/strict";
import test from "node:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import {
  themeInterestMutation,
  themePreferencesKey,
  themePreferencesQuery,
  themeSelectionMutation,
} from "./theme-interest-state.ts";

test("explicit editing serializes with interest and clears without resetting onboarding", async (t) => {
  const { client, key, gateway, mutate } = setup(t);
  const order = [];
  gateway.add = async (id) => {
    order.push("add");
    await new Promise((resolve) => setTimeout(resolve, 10));
    order.push("added");
    return { action: "select", communityIds: [id] };
  };
  const editor = {
    ...gateway,
    replace: async (ids) => {
      order.push("replace");
      return { action: ids.length ? "select" : "skip", communityIds: ids };
    },
  };
  const replace = (ids) =>
    new MutationObserver(client, themeSelectionMutation("a", client, editor)).mutate(ids);
  await Promise.all([mutate("new"), replace([])]);
  assert.deepEqual(order, ["add", "added", "replace"]);
  assert.deepEqual(client.getQueryData(key), { action: "skip", communityIds: [] });
  await replace(["x", "x", "y"]);
  assert.deepEqual(client.getQueryData(key).communityIds, ["x", "y"]);
});

test("editing rejects failed or mismatched acknowledgments and late identities", async (t) => {
  const { client, key, gateway, switchAccount } = setup(t);
  const previous = { action: "select", communityIds: ["old"] };
  client.setQueryData(key, previous);
  const editor = { ...gateway, replace: async () => previous };
  const replace = (ids) =>
    new MutationObserver(client, themeSelectionMutation("a", client, editor)).mutate(ids);
  await assert.rejects(replace([]));
  assert.deepEqual(client.getQueryData(key), previous);
  editor.replace = async () => {
    throw Error("offline");
  };
  await assert.rejects(replace(["new"]));
  assert.deepEqual(client.getQueryData(key), previous);
  editor.replace = async (_, assertOwner) => {
    switchAccount("b");
    assertOwner();
  };
  await assert.rejects(replace([]));
  assert.equal(client.getQueryData(key), undefined);
  assert.equal(client.getQueryData(themePreferencesKey("b")), undefined);
});

function setup(t) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: 0 }, mutations: { gcTime: 0 } },
  });
  t.after(() => client.clear());
  let owner = "a";
  const gateway = {
    currentUserId: () => owner,
    read: async () => ({ action: "select", communityIds: ["old"] }),
    add: async (id) => ({ action: "select", communityIds: ["old", id] }),
  };
  const key = themePreferencesKey("a");
  const mutate = (id) =>
    new MutationObserver(client, themeInterestMutation("a", client, gateway)).mutate(id);
  return {
    client,
    key,
    gateway,
    mutate,
    switchAccount: (id) => {
      owner = id;
    },
  };
}

test("acceptance stores the complete additive acknowledgment without inventing consent", async (t) => {
  const { client, key, mutate } = setup(t);
  await mutate("new");
  assert.deepEqual(client.getQueryData(key), { action: "select", communityIds: ["old", "new"] });
});

test("parallel clicks serialize and retain both server-confirmed themes", async (t) => {
  const { client, key, gateway, mutate } = setup(t);
  const ids = ["old"];
  let inFlight = 0;
  gateway.add = async (id, assertOwner) => {
    assertOwner();
    assert.equal(inFlight++, 0);
    await new Promise((resolve) => setTimeout(resolve, 5));
    ids.push(id);
    inFlight--;
    return { action: "select", communityIds: [...ids] };
  };
  await Promise.all([mutate("one"), mutate("two")]);
  assert.deepEqual(client.getQueryData(key).communityIds, ["old", "one", "two"]);
});

test("failure, malformed and mismatched acknowledgments do not replace saved preferences", async (t) => {
  const { client, key, gateway, mutate } = setup(t);
  const previous = { action: "select", communityIds: ["old"] };
  client.setQueryData(key, previous);
  for (const result of [
    undefined,
    {},
    { action: "skip", communityIds: [] },
    { action: "select", communityIds: ["other"] },
  ]) {
    gateway.add = async () => result;
    await assert.rejects(mutate("new"));
    assert.deepEqual(client.getQueryData(key), previous);
  }
  gateway.add = async () => {
    throw Error("offline");
  };
  await assert.rejects(mutate("new"));
  assert.deepEqual(client.getQueryData(key), previous);
});

test("late reads cannot undo a successful acceptance", async (t) => {
  const { client, key, gateway, mutate } = setup(t);
  const pending = Promise.withResolvers();
  let signal;
  gateway.read = async (value) => {
    signal = value;
    return pending.promise;
  };
  const reading = client.fetchQuery(themePreferencesQuery("a", gateway)).catch((error) => error);
  await mutate("new");
  assert.equal(signal.aborted, true);
  pending.resolve({ action: "select", communityIds: ["old"] });
  await reading;
  assert.deepEqual(client.getQueryData(key).communityIds, ["old", "new"]);
});

test("account changes discard late acknowledgments and stop queued dispatches", async (t) => {
  const { client, key, gateway, mutate, switchAccount } = setup(t);
  let calls = 0;
  gateway.add = async (id) => {
    calls++;
    switchAccount("b");
    return { action: "select", communityIds: [id] };
  };
  const results = await Promise.allSettled([mutate("one"), mutate("two")]);
  assert.ok(results.every((result) => result.status === "rejected"));
  assert.equal(calls, 1);
  assert.equal(client.getQueryData(key), undefined);
  assert.equal(client.getQueryData(themePreferencesKey("b")), undefined);
});

test("dispatch guard catches logout during asynchronous request preparation", async (t) => {
  const { gateway, mutate, switchAccount } = setup(t);
  let sent = false;
  gateway.add = async (_id, assertOwner) => {
    await Promise.resolve();
    switchAccount(null);
    assertOwner();
    sent = true;
  };
  await assert.rejects(mutate("new"));
  assert.equal(sent, false);
});

test("invalid reads remain errors, and a late read cannot hydrate another account", async (t) => {
  const { client, key, gateway, switchAccount } = setup(t);
  for (const response of [
    {},
    { action: "select", communityIds: [] },
    { action: "skip", communityIds: ["x"] },
  ]) {
    gateway.read = async () => response;
    await assert.rejects(client.fetchQuery(themePreferencesQuery("a", gateway)));
  }
  gateway.read = async () => {
    switchAccount("b");
    return { action: "select", communityIds: ["private"] };
  };
  await assert.rejects(client.fetchQuery(themePreferencesQuery("a", gateway)));
  assert.equal(client.getQueryData(key), undefined);
});
