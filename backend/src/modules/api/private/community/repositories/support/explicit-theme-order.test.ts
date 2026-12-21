import assert from "node:assert/strict";
import test from "node:test";
import { orderByExplicitThemes } from "./explicit-theme-order";

const post = (id: string, communityId: string) => ({ id, community: { id: communityId } });

test("explicit themes alternate while preserving each theme's existing ranking", () => {
  const items = [
    post("other", "c"),
    post("b1", "b"),
    post("a1", "a"),
    post("a2", "a"),
    post("b2", "b"),
    post("a3", "a"),
  ];
  const before = structuredClone(items);
  const result = orderByExplicitThemes(items, ["a", "b"]);
  assert.deepEqual(
    result.map(({ id }) => id),
    ["a1", "b1", "a2", "b2", "a3", "other"],
  );
  assert.deepEqual(items, before);
  assert.equal(result[0], items[2]);
});

test("empty, unavailable and duplicate choices neither hide nor duplicate posts", () => {
  const items = [post("c1", "c"), post("a1", "a"), post("c2", "c"), post("b1", "b")];
  for (const choices of [[], ["missing"]])
    assert.deepEqual(orderByExplicitThemes(items, choices), items);
  assert.deepEqual(
    orderByExplicitThemes(items, ["missing", "b", "b", "a"]).map(({ id }) => id),
    ["b1", "a1", "c1", "c2"],
  );
  assert.deepEqual(orderByExplicitThemes([], ["a"]), []);
});

test("ordering before pagination keeps all posts exactly once across pages", () => {
  const items = Array.from({ length: 53 }, (_, index) => post(String(index), String(index % 4)));
  const ordered = orderByExplicitThemes(items, ["2", "0"]);
  const pages = Array.from({ length: 6 }, (_, index) =>
    ordered.slice(index * 10, (index + 1) * 10),
  );
  assert.equal(new Set(pages.flat().map(({ id }) => id)).size, items.length);
  assert.deepEqual(new Set(pages.flat()), new Set(items));
  assert.deepEqual(
    ordered.filter(({ community }) => community.id === "2"),
    items.filter(({ community }) => community.id === "2"),
  );
});
