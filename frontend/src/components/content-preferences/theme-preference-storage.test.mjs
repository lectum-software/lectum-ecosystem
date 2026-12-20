import assert from "node:assert/strict";
import test from "node:test";
import {
  parseStoredThemePreferences,
  readLocalThemePreferences,
  rememberThemePreferences,
} from "./theme-preference-storage.ts";

test("guest and each account have separate preferences; skip cannot erase selection", () => {
  const data = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  };
  rememberThemePreferences(null, { action: "select", communityIds: ["guest"] });
  rememberThemePreferences("a", { action: "select", communityIds: ["account"] });
  assert.deepEqual(readLocalThemePreferences(null).communityIds, ["guest"]);
  assert.deepEqual(readLocalThemePreferences("a").communityIds, ["account"]);
  assert.equal(readLocalThemePreferences("b"), null);
  assert.equal(
    rememberThemePreferences("a", { action: "skip", communityIds: [] }).action,
    "select",
  );
  delete globalThis.window;
});
test("blocked browser storage still works for the current document", () => {
  globalThis.window = {
    get localStorage() {
      throw Error("denied");
    },
  };
  rememberThemePreferences("blocked", { action: "select", communityIds: ["a"] });
  assert.deepEqual(readLocalThemePreferences("blocked").communityIds, ["a"]);
  delete globalThis.window;
});
test("invalid persisted state is not accepted as a completed selection", () => {
  for (const value of [
    null,
    [],
    { action: "select", communityIds: [] },
    { action: "select", communityIds: [8] },
    { action: "skip", communityIds: ["a"] },
  ])
    assert.equal(parseStoredThemePreferences(value), null);
});
