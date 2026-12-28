import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseVideoPool, type ExplorationBudget } from "./exploration-policy";

const sample = (overrides: Partial<ExplorationBudget> = {}): ExplorationBudget => ({
  feedPosition: 4,
  previousSelections: 4,
  previousExplorations: 0,
  hasConsolidatedVideo: true,
  hasUntestedVideo: true,
  ...overrides,
});

test("the first three positions protect consolidated videos even with exploration credit", () => {
  for (const feedPosition of [1, 2, 3])
    assert.equal(chooseVideoPool(sample({ feedPosition })), "consolidated");
});

test("exploration never exceeds twenty percent of this professional's selections", () => {
  let explorations = 0;
  for (let previousSelections = 0; previousSelections < 100; previousSelections++) {
    if (
      chooseVideoPool(sample({ previousSelections, previousExplorations: explorations })) ===
      "exploration"
    )
      explorations++;
    assert.ok(explorations <= Math.floor((previousSelections + 1) / 5));
  }
  assert.equal(explorations, 20);
  assert.equal(chooseVideoPool(sample({ previousSelections: 0 })), "consolidated");
});

test("cold-start professionals remain eligible without receiving an extra opportunity", () => {
  assert.equal(
    chooseVideoPool(sample({ feedPosition: 1, hasConsolidatedVideo: false })),
    "cold-start",
  );
  assert.equal(
    chooseVideoPool(sample({ hasConsolidatedVideo: false, hasUntestedVideo: false })),
    "unavailable",
  );
  assert.equal(chooseVideoPool(sample({ hasUntestedVideo: false })), "consolidated");
});

test("malformed counters cannot create exploration budget", () => {
  for (const overrides of [
    { feedPosition: 0 },
    { previousSelections: NaN },
    { previousSelections: -1 },
    { previousSelections: Number.MAX_SAFE_INTEGER },
    { previousExplorations: 5 },
    { previousExplorations: 0.5 },
  ])
    assert.throws(() => chooseVideoPool(sample(overrides)));
});
