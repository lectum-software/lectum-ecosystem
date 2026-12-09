import assert from "node:assert/strict";
import { test } from "node:test";
import {
  REGISTRATION_CONFIRMATION_PREFIX,
  registrationConfirmationLabels,
  registrationConfirmationSummary,
} from "./registration-confirmation";

test("legacy registrations have an unknown reason, not a delivery failure or abandonment", () => {
  assert.deepEqual(registrationConfirmationSummary(), {
    reason: "unknown",
    label: "Sem histórico de confirmação",
    observed_at: null,
  });
});

test("only recognized confirmation events are classified", () => {
  const createdAt = new Date("2026-12-09T12:00:00Z");
  for (const reason of Object.keys(registrationConfirmationLabels)) {
    const summary = registrationConfirmationSummary({
      action: `${REGISTRATION_CONFIRMATION_PREFIX}${reason}`,
      createdAt,
    });
    assert.equal(summary.reason, reason);
    assert.equal(summary.observed_at, reason === "unknown" ? null : createdAt);
  }
  for (const action of [
    "store",
    "registration_confirmation.toString",
    "registration_confirmation.future",
  ]) {
    assert.equal(registrationConfirmationSummary({ action, createdAt }).reason, "unknown");
  }
});
