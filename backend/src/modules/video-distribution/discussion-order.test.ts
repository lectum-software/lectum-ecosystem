import assert from "node:assert/strict";
import { test } from "node:test";
import { DiscussionOrderStore, orderDiscussionItems } from "./discussion-order";

const rows = [
  { id: "text", author: null, children: ["child"] },
  { id: "b1", author: "b", children: [] },
  { id: "a1", author: "a", children: [] },
  { id: "b2", author: "b", children: [] },
];
const order = (featured?: string) =>
  orderDiscussionItems(
    rows,
    ["a", "b"],
    (r) => r.author,
    (r) => r.id,
    featured,
  );

test("queue precedes engagement and origin precedes queue, without modifying threads", () => {
  assert.deepEqual(
    order().map((r) => r.id),
    ["a1", "b1", "b2", "text"],
  );
  assert.deepEqual(
    order("b2").map((r) => r.id),
    ["b2", "a1", "b1", "text"],
  );
  assert.deepEqual(
    order("gone").map((r) => r.id),
    ["a1", "b1", "b2", "text"],
  );
  assert.deepEqual(
    order("text").map((r) => r.id),
    ["a1", "b1", "b2", "text"],
  );
  assert.deepEqual(rows[0]!.children, ["child"]);
  assert.equal(rows[0]!.id, "text");
});

test("snapshot stays immutable after queue changes; removed slots cannot shift pages", () => {
  const store = new DiscussionOrderStore();
  const ids = ["b2", "a1", "b1", "text"];
  const token = store.create({
    postId: "p",
    replyIds: ids,
    professionalIds: ["a", "b"],
    featuredReplyId: "b2",
  });
  ids.reverse();
  const snapshot = store.resolve(token, "p");
  assert.deepEqual(
    snapshot.replyIds.slice(0, 2).filter((id) => id !== "b2"),
    ["a1"],
  );
  assert.deepEqual(snapshot.replyIds.slice(2, 4), ["b1", "text"]);
  (snapshot.professionalIds as string[]).reverse();
  assert.deepEqual(store.resolve(token, "p").professionalIds, ["a", "b"]);
  assert.throws(() => store.resolve(token, "other"), /invalid/);
  assert.deepEqual(store.resolve(token, "p", ["new", "a1", "new"]).replyIds, [
    "b2",
    "a1",
    "b1",
    "text",
    "new",
  ]);
});

test("expired, evicted and oversized snapshots fail explicitly", () => {
  let now = 0;
  const store = new DiscussionOrderStore(() => now, 100, 1, 3);
  const value = { postId: "p", replyIds: ["a"], professionalIds: ["u"], featuredReplyId: null };
  const first = store.create(value);
  const second = store.create(value);
  assert.throws(() => store.resolve(first, "p"), /expired/);
  now = 101;
  assert.throws(() => store.resolve(second, "p"), /expired/);
  assert.throws(() => store.create({ ...value, replyIds: ["a", "b", "c"] }), /capacity/);
});
