import assert from "node:assert/strict";
import test from "node:test";
import { rankVideosByConversion } from "./video-ranking-policy";

const reference = { contextKey: "community:feed", opportunities: 100, conversions: 10 };
const video = (videoId: string, opportunities: number, conversions: number) => ({
  videoId,
  conversion: { contextKey: reference.contextKey, opportunities, conversions },
});

test("conversion precedes auxiliary interest without mixing actions into clicks", () => {
  const input = [video("favorite", 100, 2), video("contact", 100, 20)];
  assert.deepEqual(rankVideosByConversion(input, reference), ["contact", "favorite"]);
  assert.equal(input[0].videoId, "favorite");
});

test("same conversion preserves auxiliary order stably", () => {
  const input = [video("b", 100, 10), video("a", 100, 10)];
  assert.deepEqual(rankVideosByConversion(input, reference), ["b", "a"]);
  assert.deepEqual(rankVideosByConversion(input, reference), ["b", "a"]);
});

test("missing reference preserves auxiliary order instead of using raw rates", () => {
  assert.deepEqual(
    rankVideosByConversion([video("a", 100, 0), video("b", 2, 1)], {
      ...reference,
      opportunities: 0,
      conversions: 0,
    }),
    ["a", "b"],
  );
});

test("one click in two opportunities does not automatically beat established evidence", () => {
  assert.deepEqual(
    rankVideosByConversion([video("new", 2, 1), video("proven", 100, 20)], reference),
    ["proven", "new"],
  );
});

test("cold start receives common prior without inventing actual clicks", () => {
  const input = [video("new", 0, 0), video("proven", 100, 20)];
  assert.deepEqual(rankVideosByConversion(input, reference), ["proven", "new"]);
  assert.equal(input[0].conversion.conversions, 0);
});

test("ranking rejects mixed contexts, duplicate IDs and malformed evidence", () => {
  assert.throws(() => rankVideosByConversion([video("a", 1, 2)], reference));
  assert.throws(() => rankVideosByConversion([video("a", 1, 0), video("a", 2, 0)], reference));
  assert.throws(() => rankVideosByConversion([video(" ", 1, 0)], reference));
  assert.throws(() =>
    rankVideosByConversion([video("a", 1, 0)], { ...reference, contextKey: "other" }),
  );
  assert.throws(() => rankVideosByConversion([], reference, 0));
  assert.deepEqual(rankVideosByConversion([], reference), []);
});
