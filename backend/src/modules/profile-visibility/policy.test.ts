import assert from "node:assert/strict";
import test from "node:test";
import { orderProfessionalQueue } from "../video-distribution/queue-policy";
import { pausedDurationAfter, returnSchedule, visibilityPreferenceSchema } from "./policy";

const day = 86400_000;
const base = {
  pauseId: null,
  revision: 0,
  reason: "full" as const,
  note: "",
  returnDate: null,
  mode: "reminder" as const,
};
test("reason is required; only approved reasons accepted", () => {
  assert.equal(visibilityPreferenceSchema.safeParse({ ...base, reason: "" }).success, false);
  assert.equal(visibilityPreferenceSchema.safeParse({ ...base, reason: "billing" }).success, false);
});
test("date-less agenda/vacation reminders are anchored to hiding; other does not schedule", () => {
  const hidden = new Date("2026-12-30T14:00:00Z");
  assert.equal(returnSchedule(base, hidden, hidden).due_at!.getTime(), hidden.getTime() + 30 * day);
  assert.equal(returnSchedule({ ...base, reason: "holiday" }, hidden, hidden).default_delay, true);
  assert.equal(returnSchedule({ ...base, reason: "other" }, hidden, hidden).due_at, null);
});
test("all reasons support auto dates; impossible and past dates rejected", () => {
  const now = new Date("2026-12-30T14:00:00Z");
  for (const reason of ["full", "holiday", "other"] as const) {
    const result = returnSchedule(
      { ...base, reason, returnDate: "2027-01-02", mode: "auto" },
      now,
      now,
    );
    assert.equal(result.due_at!.toISOString(), "2027-01-02T12:00:00.000Z");
    assert.equal(result.return_mode, "auto");
  }
  for (const returnDate of ["2027-02-30", "2026-12-30", "2025-01-01"])
    assert.throws(() => returnSchedule({ ...base, returnDate }, now, now));
});
test("10 visible days plus 30 hidden days preserve 10 days; others may overtake", () => {
  const intervals = [{ hidden_at: new Date(10 * day), resumed_at: new Date(40 * day) }];
  assert.equal(pausedDurationAfter(0, intervals, 40 * day), 30 * day);
  const positions = [
    { professionalId: "paused", initialPosition: 0, enteredAt: 0, pausedMs: 30 * day },
    { professionalId: "waiting", initialPosition: 1, enteredAt: 5 * day },
    { professionalId: "new", initialPosition: 2, enteredAt: 38 * day },
  ];
  assert.deepEqual(
    orderProfessionalQueue(positions, new Map(), new Set(["paused", "waiting", "new"])),
    ["waiting", "paused", "new"],
  );
  assert.equal(pausedDurationAfter(35 * day, intervals, 40 * day), 5 * day);
  assert.equal(pausedDurationAfter(41 * day, intervals, 42 * day), 0);
});
