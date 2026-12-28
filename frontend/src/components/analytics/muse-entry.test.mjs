import assert from "node:assert/strict";
import { test } from "node:test";
import { observeMuseEntry, readMuseEntry } from "./muse-entry.ts";

test("Muse keeps booleans from permitted entry across navigation; no raw IDs or retroactive inference", () => {
  const values = new Map();
  const storage = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
  observeMuseEntry(storage, "session", "?gclid=private-click-value", true, false);
  assert.equal(values.size, 0);
  observeMuseEntry(
    storage,
    "session",
    "?gclid=private-click-value&utm_term=private-term",
    true,
    true,
  );
  assert.equal(JSON.stringify([...values]).includes("private"), false);
  observeMuseEntry(storage, "session", "?fbclid=another-private", false, true);
  assert.deepEqual(readMuseEntry(storage, "session"), {
    gclid: true,
    gbraid: false,
    wbraid: false,
    fbclid: false,
  });
  assert.equal(readMuseEntry(storage, "new-session"), null);
  observeMuseEntry(storage, "session", "", false, false);
  assert.equal(readMuseEntry(storage, "session"), null);
});
