import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import type { AdminRegistrationFailureUserRecord } from "../../repositories/interfaces/IAdminModerationRepository";

process.env.JWT_SECRET_KEY ||= randomBytes(32).toString("hex");
process.env.DATABASE_URL ||= "postgresql://postgres@127.0.0.1:55432/postgres";

const now = new Date("2026-12-09T12:00:00Z");
const user: AdminRegistrationFailureUserRecord = {
  id: "test-user",
  account_status: "active",
  active: true,
  confirmed: false,
  confirmed_date: null,
  confirm_date: null,
  createdAt: now,
  email: "test@example.test",
  name: "Test",
  provider: "manual",
  role: "paciente",
  logs: [],
};

test("legacy pending email remains unknown and keeps the compatible alert identifier", async () => {
  const { mapRegistrationFailureAlert } = await import("./alert-signals");
  const alert = mapRegistrationFailureAlert(user, now);
  assert.equal(alert.type, "registration_error");
  assert.equal(alert.registration_confirmation?.reason, "unknown");
  assert.equal(alert.registration_confirmation?.observed_at, null);
  assert.ok(alert.facts.some((fact) => fact.value === "Sem histórico de confirmação"));
});

test("recorded reason and date appear in the admin facts and existing search", async () => {
  const { mapRegistrationFailureAlert } = await import("./alert-signals");
  const { operationalAlertMatchesSearch } = await import("./operational-filters");
  const alert = mapRegistrationFailureAlert(
    {
      ...user,
      logs: [{ action: "registration_confirmation.code_expired", createdAt: now }],
    },
    now,
  );
  assert.equal(alert.registration_confirmation?.reason, "code_expired");
  assert.equal(alert.registration_confirmation?.observed_at, now);
  assert.ok(alert.facts.some((fact) => fact.value === now.toISOString()));
  assert.equal(operationalAlertMatchesSearch(alert, "codigo expirado"), true);
  assert.equal(operationalAlertMatchesSearch(alert, "falha no envio"), false);
});
