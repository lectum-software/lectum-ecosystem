import assert from "node:assert/strict";
import { test } from "node:test";
import { parseThemePreferenceInput } from "./policy";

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
