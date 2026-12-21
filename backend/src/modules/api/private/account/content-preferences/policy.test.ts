import assert from "node:assert/strict";
import { test } from "node:test";
import { parseThemePreferenceInput, parseThemeSelectionInput } from "./policy";

test("settings replace accepts explicit empty choices, not actions or identities", () => {
  assert.deepEqual(parseThemeSelectionInput({ communityIds: [] }), {
    action: "skip",
    communityIds: [],
  });
  assert.deepEqual(parseThemeSelectionInput({ communityIds: ["a", "a"] }), {
    action: "select",
    communityIds: ["a"],
  });
  for (const input of [
    null,
    [],
    {},
    { communityIds: [1] },
    { communityIds: [""] },
    { communityIds: [], userId: "other" },
    { communityIds: [], action: "skip" },
    { communityIds: Array(501).fill("a") },
    { communityIds: ["a".repeat(129)] },
  ])
    assert.equal(parseThemeSelectionInput(input), null);
});

test("selection and dismissal are distinct; selections are deduplicated", () => {
  assert.deepEqual(parseThemePreferenceInput({ action: "select", communityIds: ["a", "a"] }), {
    action: "select",
    communityIds: ["a"],
  });
  assert.deepEqual(parseThemePreferenceInput({ action: "skip", communityIds: [] }), {
    action: "skip",
    communityIds: [],
  });
});
test("malformed payloads, injected identity and empty selections are rejected", () => {
  for (const value of [
    null,
    [],
    {},
    { action: "select", communityIds: [] },
    { action: "skip", communityIds: ["a"] },
    { action: "select", communityIds: [1] },
    { action: "select", communityIds: ["a"], userId: "other" },
    { action: "select", communityIds: ["x".repeat(129)] },
    { action: "select", communityIds: Array(501).fill("a") },
  ])
    assert.equal(parseThemePreferenceInput(value), null);
});
