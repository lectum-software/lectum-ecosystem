import assert from "node:assert/strict";
import test from "node:test";
import {
  REFERRAL_DAY_MS as day,
  referralBlocksCollection,
  referralReminderDue,
} from "./trial-policy";

const start = new Date("2026-01-01T12:00:00Z");
const at = (days: number) => new Date(start.getTime() + days * day);
const trial = {
  state: "trial",
  trial_started_at: start,
  trial_ends_at: at(30),
  qualification_ends_at: at(90),
  validation_source: "api_approved",
  validation_reference: "validation-local",
};
test("collection is blocked throughout pending validation and the full 30-day period", () => {
  assert.equal(referralBlocksCollection(trial, at(29.999)), true);
  assert.equal(referralBlocksCollection(trial, at(30)), false);
  assert.equal(referralBlocksCollection({ ...trial, state: "pending_validation" }, at(400)), true);
  for (const override of [
    { state: "rejected" },
    { state: "unknown" },
    { trial_started_at: null },
    { trial_ends_at: at(29) },
    { qualification_ends_at: at(89) },
    { validation_source: null },
    { validation_reference: " " },
  ])
    assert.equal(referralBlocksCollection({ ...trial, ...override }, at(40)), true);
  assert.equal(referralBlocksCollection(trial, new Date(NaN)), true);
  assert.equal(
    referralBlocksCollection({ ...trial, validation_source: "admin_approved" }, at(30)),
    false,
  );
});
test("reminder is due only in the last three days with active renewal", () => {
  assert.equal(referralReminderDue(trial, true, at(26.999)), false);
  assert.equal(referralReminderDue(trial, true, at(27)), true);
  assert.equal(referralReminderDue(trial, true, at(29.99)), true);
  assert.equal(referralReminderDue(trial, true, at(30)), false);
  assert.equal(referralReminderDue(trial, false, at(28)), false);
  assert.equal(referralReminderDue({ ...trial, state: "cancelled" }, true, at(28)), false);
  assert.equal(referralReminderDue({ ...trial, validation_reference: null }, true, at(28)), false);
});
