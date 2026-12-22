import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createFeedDocumentFlows } from "./feed-document-flows.ts";

function fixture() {
  const data = new Map();
  const storage = {
    read: (key) => data.get(key) ?? null,
    write: (key, value) => data.set(key, value),
    remove: (key) => data.delete(key),
    createId: randomUUID,
  };
  return { data, storage };
}
test("remount and return share a document flow; reload starts a successor", () => {
  const { data, storage } = fixture();
  const document = createFeedDocumentFlows(storage);
  const first = document.get("owner-home");
  assert.equal(first.previousStateId, undefined);
  assert.deepEqual(document.get("owner-home"), first);
  const returned = document.get("owner-home");
  returned.stateId = "cannot mutate cache";
  assert.deepEqual(document.get("owner-home"), first);
  const reload = createFeedDocumentFlows(storage).get("owner-home");
  assert.notEqual(reload.stateId, first.stateId);
  assert.equal(reload.previousStateId, first.stateId);
  assert.equal(data.get("owner-home"), reload.stateId);
});
test("owner, context and learning generation remain isolated", () => {
  const { storage } = fixture();
  const document = createFeedDocumentFlows(storage);
  const flows = ["user-a-home-0", "user-a-community-0", "user-b-home-0", "user-a-home-1"].map(
    (key) => document.get(key),
  );
  assert.equal(new Set(flows.map((flow) => flow.stateId)).size, 4);
  assert.ok(flows.every((flow) => !flow.previousStateId));
});
test("legacy UUID is accepted, corrupted storage ignored, unavailable storage stays stable", () => {
  const { data, storage } = fixture();
  const previous = randomUUID();
  data.set("legacy", previous);
  data.set("broken", '{"members":[]}');
  const document = createFeedDocumentFlows(storage);
  assert.equal(document.get("legacy").previousStateId, previous);
  assert.equal(document.get("broken").previousStateId, undefined);
  const failing = createFeedDocumentFlows({
    ...storage,
    read: () => {
      throw new Error("denied");
    },
    write: () => {
      throw new Error("denied");
    },
  });
  assert.deepEqual(failing.get("key"), failing.get("key"));
});
test("stale disposal cannot erase a newer flow; disabled flow can be recreated", () => {
  const { data, storage } = fixture();
  const document = createFeedDocumentFlows(storage);
  const first = document.get("key");
  document.clear("key", randomUUID());
  assert.equal(data.get("key"), first.stateId);
  document.clear("key", first.stateId);
  assert.equal(data.has("key"), false);
  const next = document.get("key");
  assert.notEqual(next.stateId, first.stateId);
  assert.equal(next.previousStateId, undefined);
  document.clear("key", first.stateId);
  assert.deepEqual(document.get("key"), next);
});
