import assert from "node:assert/strict";
import { test } from "node:test";
import { EXPOSURE_RETENTION_MS, isExposureWritable } from "./exposure-retention-policy";

test("exposure writes close exactly at ninety elapsed days", () => {
  const issued = new Date("2026-10-01T12:00:00Z");
  for (const age of [0, 1, EXPOSURE_RETENTION_MS - 1])
    assert.equal(isExposureWritable(issued, new Date(issued.getTime() + age)), true);
  for (const age of [-1, EXPOSURE_RETENTION_MS, EXPOSURE_RETENTION_MS + 1])
    assert.equal(isExposureWritable(issued, new Date(issued.getTime() + age)), false);
  assert.equal(isExposureWritable(new Date(NaN), issued), false);
  assert.equal(isExposureWritable(issued, new Date(NaN)), false);
});
