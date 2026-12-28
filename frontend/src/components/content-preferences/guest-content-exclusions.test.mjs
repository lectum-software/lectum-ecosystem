import assert from "node:assert/strict";
import test from "node:test";
import {
  GUEST_EXCLUSIONS_KEY,
  parseGuestContentExclusions,
  readGuestContentExclusions,
  updateGuestContentExclusion,
} from "./guest-content-exclusions.ts";

test("guest exclusions merge, restore and cannot mutate through returned objects", async () => {
  const data = new Map();
  const events = [];
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
    dispatchEvent: (event) => events.push(event.type),
  };
  try {
    await updateGuestContentExclusion("professional", "one", true, () => {});
    await updateGuestContentExclusion("theme", "two", true, () => {});
    await updateGuestContentExclusion("professional", "one", true, () => {});
    const value = readGuestContentExclusions();
    assert.deepEqual(value, { hiddenCommunityIds: ["two"], hiddenProfessionalIds: ["one"] });
    value.hiddenProfessionalIds.push("other");
    assert.deepEqual(readGuestContentExclusions().hiddenProfessionalIds, ["one"]);
    await assert.rejects(
      updateGuestContentExclusion("theme", "wrong", true, () => {
        throw Error("login");
      }),
    );
    assert.equal(events.length, 3);
    await updateGuestContentExclusion("professional", "one", false, () => {});
    assert.deepEqual(readGuestContentExclusions(), {
      hiddenCommunityIds: ["two"],
      hiddenProfessionalIds: [],
    });
    data.set(GUEST_EXCLUSIONS_KEY, "{broken");
    assert.deepEqual(readGuestContentExclusions(), {
      hiddenCommunityIds: [],
      hiddenProfessionalIds: [],
    });
    await updateGuestContentExclusion("theme", "local", true, () => {});
    data.clear();
    assert.deepEqual(readGuestContentExclusions().hiddenCommunityIds, []);
  } finally {
    delete globalThis.window;
  }
});

test("denied storage retains only document choices and malformed lists are rejected", async () => {
  globalThis.window = {
    get localStorage() {
      throw Error("denied");
    },
    dispatchEvent: () => {},
  };
  try {
    await updateGuestContentExclusion("theme", "memory", true, () => {});
    assert.deepEqual(readGuestContentExclusions().hiddenCommunityIds, ["memory"]);
    for (const value of [
      null,
      [],
      {},
      { hiddenCommunityIds: [5], hiddenProfessionalIds: [] },
      { hiddenCommunityIds: [], hiddenProfessionalIds: Array(501).fill("one") },
    ])
      assert.equal(parseGuestContentExclusions(value), null);
    await assert.rejects(updateGuestContentExclusion("theme", "", true, () => {}));
  } finally {
    Object.defineProperty(window, "localStorage", {
      value: { getItem: () => null, setItem: () => {} },
    });
    await updateGuestContentExclusion("theme", "memory", false, () => {});
    delete globalThis.window;
  }
});

test("quota exhaustion preserves a choice even when reads still work", async () => {
  let writable = false;
  const data = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        if (!writable) throw Error("quota");
        data.set(key, value);
      },
    },
    dispatchEvent: () => {},
  };
  try {
    await updateGuestContentExclusion("professional", "quota", true, () => {});
    assert.deepEqual(readGuestContentExclusions().hiddenProfessionalIds, ["quota"]);
    writable = true;
    await updateGuestContentExclusion("professional", "quota", false, () => {});
    assert.deepEqual(readGuestContentExclusions().hiddenProfessionalIds, []);
  } finally {
    delete globalThis.window;
  }
});

test("waiting for a browser lock rechecks login before changing the guest preference", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  let release;
  let guest = true;
  const data = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
    dispatchEvent: () => {},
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
    const pending = updateGuestContentExclusion("professional", "one", true, () => {
      if (!guest) throw Error("login");
    });
    guest = false;
    release();
    await assert.rejects(pending);
    assert.equal(data.size, 0);
    guest = true;
    const merged = updateGuestContentExclusion("professional", "one", true, () => {});
    data.set(
      GUEST_EXCLUSIONS_KEY,
      JSON.stringify({ hiddenCommunityIds: ["another-tab"], hiddenProfessionalIds: [] }),
    );
    release();
    assert.deepEqual(await merged, {
      hiddenCommunityIds: ["another-tab"],
      hiddenProfessionalIds: ["one"],
    });
  } finally {
    if (original) Object.defineProperty(globalThis, "navigator", original);
    else delete globalThis.navigator;
    delete globalThis.window;
  }
});
