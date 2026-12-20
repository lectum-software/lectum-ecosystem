import assert from "node:assert/strict";
import { test } from "node:test";
import { orderDirectoryDistribution } from "./directory-policy";
import { summarizeResults } from "./result-policy";

const candidate = (id: string, verified = true) => ({
  item: { user: { id }, video_url: "/public/files/psychologist/video/test.mp4" },
  ranking: { isVerified: verified },
});
const ids = (items: ReturnType<typeof candidate>[] | null) =>
  items?.map(({ item }) => item.user.id);
const established = summarizeResults([1, 2, 3, 4, 5]);

test("directory reserves one launch promotion per five without losing ordinary queue members", () => {
  const queue = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
  const candidates = queue.map((id) => candidate(id));
  const results = new Map(queue.slice(0, 8).map((id) => [id, established]));
  const ordered = orderDirectoryDistribution(candidates, queue, results);
  assert.deepEqual(ids(ordered), ["i", "a", "b", "c", "d", "j", "e", "f", "g", "h"]);
  assert.deepEqual(ids(candidates), queue);
});

test("fifth global result ends launch priority even when all results came from community", () => {
  const candidates = ["a", "b", "c"].map((id) => candidate(id));
  const results = new Map([
    ["a", established],
    ["b", established],
  ]);
  assert.deepEqual(ids(orderDirectoryDistribution(candidates, ["a", "b", "c"], results)), [
    "c",
    "a",
    "b",
  ]);
  results.set("c", established);
  assert.deepEqual(ids(orderDirectoryDistribution(candidates, ["a", "b", "c"], results)), [
    "a",
    "b",
    "c",
  ]);
});

test("verified tier precedes free profiles and search never imports other professionals", () => {
  const candidates = [
    candidate("free", false),
    candidate("b"),
    candidate("a"),
    candidate("free2", false),
  ];
  const ordered = orderDirectoryDistribution(candidates, ["outside", "a", "free", "b"], new Map());
  assert.deepEqual(ids(ordered), ["a", "b", "free", "free2"]);
  assert.equal(ordered?.length, candidates.length);
});

test("missing enrollment requests fallback rather than punishing a new professional", () => {
  assert.equal(orderDirectoryDistribution([candidate("new")], [], new Map()), null);
  assert.deepEqual(orderDirectoryDistribution([], [], new Map()), []);
  assert.throws(() =>
    orderDirectoryDistribution([candidate("a"), candidate("a")], ["a"], new Map()),
  );
});

test("pagination after ranking is a partition of the same complete catalog", () => {
  const candidates = Array.from({ length: 12 }, (_, index) => candidate(String(index)));
  const ordered = orderDirectoryDistribution(candidates, ids(candidates)!, new Map())!;
  assert.deepEqual(
    [...ordered.slice(0, 5), ...ordered.slice(5, 10), ...ordered.slice(10)],
    ordered,
  );
  assert.equal(new Set(ids(ordered)).size, 12);
});
