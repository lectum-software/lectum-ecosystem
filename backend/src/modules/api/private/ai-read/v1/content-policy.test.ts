import assert from "node:assert/strict";
import { test } from "node:test";
import { contentPermitted } from "./repositories/ContentRepository";
import { localTimestamp } from "./use-cases/analytics";
import { civilInterval } from "./validator/analytics";

test("content permission blocks false/ineligible and permits unknown for internal selection", () => {
  assert.equal(contentPermitted(true, null), true);
  assert.equal(contentPermitted(true, false), false);
  assert.equal(contentPermitted(false, true), false);
  assert.equal(contentPermitted(false, null), false);
});
test("civil day and historical timezone offset are explicit", () => {
  assert.equal(
    civilInterval("2026-12-18", "2026-12-19", new Date("2026-12-21T12:00:00Z")).partial,
    false,
  );
  assert.equal(
    civilInterval("2026-12-21", "2026-12-22", new Date("2026-12-21T12:00:00Z")).partial,
    true,
  );
  assert.throws(() => civilInterval("2026-02-30", "2026-03-01"));
  assert.equal(localTimestamp(new Date("2026-12-19T02:59:59Z")), "2026-12-18T23:59:59-03:00");
  assert.equal(localTimestamp(new Date("2018-12-18T12:00:00Z")), "2018-12-18T10:00:00-02:00");
});
