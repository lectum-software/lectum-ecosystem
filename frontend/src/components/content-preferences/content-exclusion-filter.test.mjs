import assert from "node:assert/strict";
import test from "node:test";
import { contentExclusionsKey, filterContentPosts } from "./content-exclusion-filter.ts";

const post = (id, author, theme = "theme", reply = null) => ({
  id,
  author: { id: author },
  community: { id: theme },
  highlighted_professional_reply: reply ? { author: { id: reply } } : null,
  other_professional_reply_authors: [{ id: "hidden" }, { id: "other" }],
});
test("recommendation projection preserves order and never promotes a different video locally", () => {
  const original = [
    post("one", "a"),
    post("two", "b", "theme", "hidden"),
    post("three", "hidden"),
    post("four", "c"),
  ];
  const before = structuredClone(original);
  const result = filterContentPosts(
    original,
    { professionalIds: ["hidden"], communityIds: [] },
    true,
  );
  assert.deepEqual(
    result.map((item) => item.id),
    ["one", "four"],
  );
  assert.deepEqual(result[0].other_professional_reply_authors, [{ id: "other" }]);
  assert.deepEqual(original, before);
});
test("a hidden theme is suppressed in home but remains accessible in its own community", () => {
  const original = [post("one", "a"), post("two", "b", "another")];
  const exclusions = { professionalIds: [], communityIds: ["theme"] };
  assert.deepEqual(
    filterContentPosts(original, exclusions, true).map((item) => item.id),
    ["two"],
  );
  assert.deepEqual(filterContentPosts(original, exclusions, false), original);
});
test("preference identity is stable for reordered or duplicated IDs", () => {
  assert.equal(
    contentExclusionsKey({ professionalIds: ["b", "a", "a"], communityIds: ["z", "y"] }),
    contentExclusionsKey({ professionalIds: ["a", "b"], communityIds: ["y", "z"] }),
  );
});
