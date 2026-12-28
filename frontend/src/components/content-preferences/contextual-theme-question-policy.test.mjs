import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_THEME_QUESTION_LIMITS,
  planContextualThemeQuestion,
} from "./contextual-theme-question-policy.ts";

const content = (index, batchNumber = 3, communityId = "theme") => ({
  id: String(index),
  batchNumber,
  communityId,
});
const input = (overrides = {}) => ({
  surface: "home",
  contents: Array.from({ length: 20 }, (_, index) => content(index)),
  otherPromptPositions: [],
  shownThisSession: 0,
  hiddenCommunityIds: new Set(),
  selectedCommunityIds: new Set(),
  deferredCommunityIds: new Set(),
  ...overrides,
});

test("approved defaults are immutable and one displayed question exhausts the session", () => {
  assert.deepEqual(DEFAULT_THEME_QUESTION_LIMITS, {
    maxPerSession: 1,
    firstBatch: 3,
    contentGap: 5,
  });
  assert.ok(Object.isFrozen(DEFAULT_THEME_QUESTION_LIMITS));
  for (const shownThisSession of [1, 2, 100])
    assert.equal(planContextualThemeQuestion(input({ shownThisSession })), null);
  assert.equal(planContextualThemeQuestion(input({ surface: "community" })), null);
});

test("uses actual batch numbers, including batches with fewer than five videos", () => {
  const result = planContextualThemeQuestion(
    input({ contents: [content(0, 1), content(1, 2), content(2, 3, "third")] }),
  );
  assert.deepEqual(result, {
    afterContentId: "2",
    communityId: "third",
    contentPosition: 3,
  });
  assert.equal(
    planContextualThemeQuestion(
      input({ contents: Array.from({ length: 25 }, (_, i) => content(i, 2)) }),
    ),
    null,
  );
});

test("five intervening contents separate the question from earlier and future prompts", () => {
  assert.equal(
    planContextualThemeQuestion(input({ otherPromptPositions: [4] })).contentPosition,
    9,
  );
  assert.equal(
    planContextualThemeQuestion(input({ otherPromptPositions: [4, 12] })).contentPosition,
    17,
  );
  assert.equal(
    planContextualThemeQuestion(input({ otherPromptPositions: [6] })).contentPosition,
    1,
  );
  assert.equal(
    planContextualThemeQuestion(input({ contents: [content(0)], otherPromptPositions: [1] })),
    null,
  );
});

test("only the preceding content supplies the theme; explicit and deferred choices win", () => {
  const value = input({
    contents: [
      content(0, 3, "hidden"),
      content(1, 3, "selected"),
      content(2, 3, "later"),
      content(3, 3, "new"),
    ],
    hiddenCommunityIds: new Set(["hidden"]),
    selectedCommunityIds: new Set(["selected"]),
    deferredCommunityIds: new Set(["later"]),
  });
  assert.equal(planContextualThemeQuestion(value).communityId, "new");
  assert.equal(value.shownThisSession, 0);
  assert.deepEqual(planContextualThemeQuestion(value), planContextualThemeQuestion(value));
  assert.equal(value.hiddenCommunityIds.size, 1);
});

test("empty, ambiguous or invalid inputs fail closed", () => {
  for (const overrides of [
    { contents: [] },
    { contents: [content(0), content(0)] },
    { contents: [content(0, 0)] },
    { contents: [content(0, 3, "")] },
    { shownThisSession: -1 },
    { shownThisSession: Number.NaN },
    { otherPromptPositions: [-1] },
    { otherPromptPositions: [1.5] },
  ])
    assert.equal(planContextualThemeQuestion(input(overrides)), null);
  for (const limits of [
    { maxPerSession: 0, firstBatch: 3, contentGap: 5 },
    { maxPerSession: 1, firstBatch: 0, contentGap: 5 },
    { maxPerSession: 1, firstBatch: 3, contentGap: Number.NaN },
  ])
    assert.equal(planContextualThemeQuestion(input(), limits), null);
});

test("limits are configurable without mutating the approved defaults", () => {
  assert.equal(
    planContextualThemeQuestion(input({ otherPromptPositions: [0] }), {
      maxPerSession: 1,
      firstBatch: 3,
      contentGap: 7,
    }).contentPosition,
    7,
  );
  assert.equal(DEFAULT_THEME_QUESTION_LIMITS.contentGap, 5);
});

test("presentations count toward spacing but never supply an invented theme", () => {
  const result = planContextualThemeQuestion(
    input({
      contents: [
        content(0, 3, null),
        content(1, 3, null),
        content(2, 3, null),
        content(3, 3, null),
        content(4, 3, "real-theme"),
      ],
      otherPromptPositions: [0],
    }),
  );
  assert.deepEqual(result, { afterContentId: "4", communityId: "real-theme", contentPosition: 5 });
  assert.equal(planContextualThemeQuestion(input({ contents: [content(0, 3, null)] })), null);
});
