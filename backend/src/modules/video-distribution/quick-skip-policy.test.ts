import assert from "node:assert/strict";
import test from "node:test";
import { assessQuickSkips } from "./quick-skip-policy";

const base = { passages: 100, visitors: 30, skips: 40, expectedSkips: 20, comparableContexts: 1 };
test("quick skip monitoring requires 100 passages, 30 visitors and twice the contextual rate", () => {
  assert.equal(assessQuickSkips(base).status, "frequent_quick_skips");
  assert.equal(assessQuickSkips({ ...base, skips: 39 }).status, "not_flagged");
  assert.equal(assessQuickSkips({ ...base, passages: 99 }).status, "insufficient_data");
  assert.equal(assessQuickSkips({ ...base, visitors: 29 }).status, "insufficient_data");
  assert.equal(assessQuickSkips({ ...base, expectedSkips: 0 }).status, "insufficient_data");
  assert.equal(assessQuickSkips({ ...base, comparableContexts: 0 }).status, "insufficient_data");
});
test("invalid and empty evidence cannot become a quick skip alert", () => {
  assert.equal(
    assessQuickSkips({
      passages: 0,
      visitors: 0,
      skips: 0,
      expectedSkips: 0,
      comparableContexts: 0,
    }).status,
    "insufficient_data",
  );
  for (const patch of [{ visitors: 101 }, { skips: 101 }, { expectedSkips: NaN }, { passages: -1 }])
    assert.throws(() => assessQuickSkips({ ...base, ...patch }));
});
