import assert from "node:assert/strict";
import test from "node:test";
import { orderContextualFeed } from "./contextual-feed-policy";
import type { FeedVideoCandidate } from "./feed-candidates-repository";

const video = (professionalId: string, postId: string, theme = "anxiety"): FeedVideoCandidate => ({
  professionalId,
  postId,
  kind: "response",
  replyId: `${professionalId}-${postId}`,
  mediaId: null,
  mediaUrl: `video:${postId}`,
  communitySlug: theme,
});

test("contextual feed uses queue before post order and keeps the best candidate per professional", () => {
  const candidates = [video("b", "b-best"), video("a", "a-best"), video("a", "a-next")];
  const result = orderContextualFeed(candidates, ["a", "b"], new Set());
  assert.deepEqual(
    result.map((item) => item.postId),
    ["a-best", "b-best", "a-next"],
  );
  assert.equal(candidates.length, 3);
});

test("a shared post is delivered once with the queue-selected professional", () => {
  const result = orderContextualFeed(
    [video("b", "shared"), video("a", "shared"), video("b", "other")],
    ["a", "b"],
    new Set(),
  );
  assert.deepEqual(
    result.map((item) => [item.postId, item.professionalId]),
    [
      ["shared", "a"],
      ["other", "b"],
    ],
  );
});

test("explicit topic preference precedes the ordinary queue without learning", () => {
  const result = orderContextualFeed(
    [video("a", "a"), video("b", "b", "relationships")],
    ["a", "b"],
    new Set(),
    ["relationships"],
  );
  assert.equal(result[0].postId, "b");
  assert.equal(result.length, 2);
});

test("one launch slot shares the batch with the ordinary queue", () => {
  const ids = ["a", "b", "c", "d", "e", "new"];
  const result = orderContextualFeed(
    ids.map((id) => video(id, id)),
    ids,
    new Set(["new"]),
  );
  assert.ok(result.slice(0, 5).some((item) => item.professionalId === "new"));
  assert.equal(result.length, 6);
  assert.equal(new Set(result.map((item) => item.postId)).size, 6);
});

test("candidates outside the activated queue cannot receive queue priority", () => {
  assert.deepEqual(orderContextualFeed([video("other", "post")], ["a"], new Set()), []);
});
