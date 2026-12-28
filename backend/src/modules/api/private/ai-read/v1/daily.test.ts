import assert from "node:assert/strict";
import { mock, test } from "node:test";
import {
  museSignalSnapshot,
  recordMuseSignal,
} from "@/modules/video-measurement/operational-signals";
import { dailyRetentionDays, dailyWindow } from "./use-cases/daily-rollup";
import { evaluateOperationalHealth, type OperationalCounts } from "./use-cases/operational-health";

test("daily windows use closed Sao Paulo days and never manufacture old history", () => {
  const now = new Date("2026-12-29T02:59:59Z");
  assert.equal(dailyWindow("2026-12-27", now).end.toISOString(), "2026-12-28T03:00:00.000Z");
  assert.throws(() => dailyWindow("2026-12-28", now), /closed_recent/);
  assert.throws(() => dailyWindow("2026-11-01", now), /closed_recent/);
  assert.throws(() => dailyWindow("2026-02-30", now), /invalid_day/);
  delete process.env.MUSE_DAILY_RETENTION_DAYS;
  assert.throws(dailyRetentionDays);
  for (const value of ["30", "731", "NaN", "90.5"]) {
    process.env.MUSE_DAILY_RETENTION_DAYS = value;
    assert.throws(dailyRetentionDays);
  }
  delete process.env.MUSE_DAILY_RETENTION_DAYS;
});
test("operational rules require adequate sample and distinguish unknown coverage", () => {
  const zero: OperationalCounts = {
    deliveries: 0,
    receipts: 0,
    observations: 0,
    closed: 0,
    http_422: 0,
    http_429: 0,
    http_503: 0,
    expired_measurements: 0,
    expired_audits: 0,
    expired_rollups: 0,
    stale_readiness: 0,
    stuck_readiness: 0,
    failed_readiness: 0,
    unprepared_days: 0,
    stale_daily_snapshots: 0,
  };
  const empty = evaluateOperationalHealth(zero);
  assert.equal(empty.receipt_coverage.rate, null);
  assert.equal(empty.sample_sufficient, false);
  assert.equal(empty.alerts.length, 0);
  const bad = evaluateOperationalHealth({
    ...zero,
    deliveries: 100,
    receipts: 50,
    observations: 50,
    closed: 10,
    http_503: 1,
    http_429: 5,
    http_422: 1,
    expired_measurements: 1001,
    expired_audits: 2,
    expired_rollups: 1,
    stale_readiness: 3,
    stuck_readiness: 1,
    failed_readiness: 1,
    unprepared_days: 2,
    stale_daily_snapshots: 1,
  });
  assert.equal(bad.status, "critical");
  assert.equal(bad.alerts.length, 13);
});
test("fixed-code operational logs default off, rate limit per code and contain no request payload", () => {
  const capture = mock.method(console, "warn", () => {});
  try {
    delete process.env.MUSE_OPERATIONAL_ALERTS_ENABLED;
    recordMuseSignal("delivery_failed");
    assert.equal(capture.mock.callCount(), 0);
    process.env.MUSE_OPERATIONAL_ALERTS_ENABLED = "true";
    recordMuseSignal("delivery_failed");
    recordMuseSignal("delivery_failed");
    assert.equal(capture.mock.callCount(), 1);
    const event = JSON.parse(capture.mock.calls[0].arguments[1] as string);
    assert.deepEqual(Object.keys(event).sort(), ["basis", "code", "count", "process_started_at"]);
    assert.equal(museSignalSnapshot().counts.delivery_failed, 3);
  } finally {
    capture.mock.restore();
    delete process.env.MUSE_OPERATIONAL_ALERTS_ENABLED;
  }
});
