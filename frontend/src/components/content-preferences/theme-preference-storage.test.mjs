import assert from "node:assert/strict";
import test from "node:test";
import {
  addGuestThemeInterest,
  parseStoredThemePreferences,
  readLocalThemePreferences,
  rememberThemePreferences,
  replaceGuestThemePreferences,
} from "./theme-preference-storage.ts";

test("explicit guest replacement clears completed choices without touching an account", async () => {
  const data = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  };
  try {
    rememberThemePreferences("edit-account", { action: "select", communityIds: ["private"] });
    await replaceGuestThemePreferences(["one", "one"], () => {});
    assert.deepEqual(readLocalThemePreferences(null).communityIds, ["one"]);
    await replaceGuestThemePreferences([], () => {});
    assert.deepEqual(readLocalThemePreferences(null), { action: "skip", communityIds: [] });
    assert.deepEqual(readLocalThemePreferences("edit-account").communityIds, ["private"]);
    await assert.rejects(
      replaceGuestThemePreferences(["wrong"], () => {
        throw Error("changed");
      }),
    );
    assert.equal(readLocalThemePreferences(null).action, "skip");
    await assert.rejects(replaceGuestThemePreferences([""], () => {}));
  } finally {
    delete globalThis.window;
  }
});

test("guest additions preserve earlier themes and reject a changed identity", async () => {
  const data = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  };
  try {
    rememberThemePreferences(null, { action: "select", communityIds: ["existing"] });
    await addGuestThemeInterest("new", () => {});
    await addGuestThemeInterest("new", () => {});
    assert.deepEqual(readLocalThemePreferences(null).communityIds, ["existing", "new"]);
    await assert.rejects(
      addGuestThemeInterest("wrong-owner", () => {
        throw Error("changed");
      }),
    );
    assert.deepEqual(readLocalThemePreferences(null).communityIds, ["existing", "new"]);
  } finally {
    delete globalThis.window;
  }
});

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

test("guest merge rechecks identity and reads preferences after acquiring the lock", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const data = new Map();
  let release;
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      locks: {
        request: async (_, callback) => {
          await new Promise((resolve) => {
            release = resolve;
          });
          return callback();
        },
      },
    },
  });
  try {
    rememberThemePreferences(null, { action: "select", communityIds: ["first"] });
    const pending = addGuestThemeInterest("new", () => {});
    rememberThemePreferences(null, { action: "select", communityIds: ["first", "other-tab"] });
    release();
    assert.deepEqual((await pending).communityIds, ["first", "other-tab", "new"]);
    let guest = true;
    const changed = addGuestThemeInterest("forbidden", () => {
      if (!guest) throw Error("changed");
    });
    guest = false;
    release();
    await assert.rejects(changed);
    assert.deepEqual(readLocalThemePreferences(null).communityIds, ["first", "other-tab", "new"]);
    guest = true;
    const editing = replaceGuestThemePreferences([], () => {
      if (!guest) throw Error("changed");
    });
    guest = false;
    release();
    await assert.rejects(editing);
    assert.deepEqual(readLocalThemePreferences(null).communityIds, ["first", "other-tab", "new"]);
  } finally {
    delete globalThis.window;
    if (original) Object.defineProperty(globalThis, "navigator", original);
    else delete globalThis.navigator;
  }
});
