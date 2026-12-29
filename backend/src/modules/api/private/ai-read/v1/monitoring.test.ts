import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { authenticate, requireDomain } from "./auth";
import { parse } from "./validator";
import { monitoringPeriods, monitoringSchema } from "./validator/monitoring";

test("monitoring uses closed Sao Paulo civil days and rejects misleading incrementals", () => {
  const periods = monitoringPeriods("2026-12-28T02:59:59Z", 7);
  assert.deepEqual(periods.current, { from: "2026-12-20", to: "2026-12-27" });
  assert.deepEqual(periods.previous, { from: "2026-12-13", to: "2026-12-20" });
  assert.equal(monitoringPeriods("2026-12-28T03:00:00Z", 7).current.to, "2026-12-28");
  for (const input of [
    { updated_since: "2026-12-20T00:00:00Z" },
    { limit: 26 },
    { period_days: 31 },
    { cursor: "not-a-cursor" },
  ])
    assert.throws(() => parse(monitoringSchema, input));
});
test("monitoring credential is independent, revocable and cannot alias another domain", () => {
  const token = "monitoring-test-only-not-a-production-token";
  const env = {
    MUSE_READ_ENABLED: "true",
    MUSE_MONITORING_KEY_ID: "test",
    MUSE_MONITORING_TOKEN_HASH: createHash("sha256").update(token).digest("hex"),
  };
  const principal = authenticate(`Bearer ${token}`, env);
  assert.equal(principal.domain, "monitoring");
  assert.throws(() => requireDomain(principal, "leads"));
  assert.throws(() =>
    authenticate(`Bearer ${token}`, { ...env, MUSE_MONITORING_TOKEN_HASH: undefined }),
  );
  assert.throws(() =>
    authenticate(`Bearer ${token}`, {
      ...env,
      MUSE_CONTENT_KEY_ID: "other",
      MUSE_CONTENT_TOKEN_HASH: env.MUSE_MONITORING_TOKEN_HASH,
    }),
  );
});
