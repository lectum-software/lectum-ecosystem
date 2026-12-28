import assert from "node:assert/strict";
import test from "node:test";
import { assessLowConversion, type MonitoringCohort } from "./low-conversion-policy";

const cohort = (patch: Partial<MonitoringCohort> = {}): MonitoringCohort => ({
  contextKey: "home:topic",
  qualified: 100,
  opportunities: 100,
  conversions: 2,
  referenceOpportunities: 100,
  referenceConversions: 5,
  ...patch,
});
test("low conversion requires the approved sample and strict half-result threshold", () => {
  assert.equal(assessLowConversion([cohort()], 2).status, "low_conversion");
  assert.equal(assessLowConversion([cohort({ qualified: 99 })], 2).status, "insufficient_data");
  assert.equal(
    assessLowConversion([cohort({ referenceConversions: 4 })], 0).status,
    "insufficient_data",
  );
  assert.equal(assessLowConversion([cohort()], 3).status, "not_flagged");
  assert.equal(
    assessLowConversion([cohort({ referenceConversions: 10 })], 5).status,
    "not_flagged",
  );
});
test("sparse reference and unmatched topics cannot manufacture a deficit", () => {
  assert.equal(
    assessLowConversion(
      [
        cohort({
          referenceOpportunities: 1,
          referenceConversions: 1,
        }),
      ],
      0,
    ).status,
    "insufficient_data",
  );
  const result = assessLowConversion(
    [
      cohort({ qualified: 50, opportunities: 50 }),
      cohort({ contextKey: "community:other", referenceOpportunities: 0, referenceConversions: 0 }),
    ],
    0,
  );
  assert.equal(result.qualified, 150);
  assert.equal(result.comparableQualified, 50);
  assert.equal(result.status, "insufficient_data");
});
test("all-origin results protect successful professionals without double counting attribution", () => {
  const result = assessLowConversion([cohort()], 5);
  assert.equal(result.creditedResults, 5);
  assert.equal(result.attributedResults, 2);
  assert.equal(result.status, "not_flagged");
});
test("invalid evidence fails explicitly instead of producing a monitoring label", () => {
  assert.throws(() => assessLowConversion([cohort(), cohort()], 0));
  assert.throws(() => assessLowConversion([cohort({ conversions: 101 })], 0));
  assert.throws(() => assessLowConversion([cohort({ qualified: -1 })], 0));
  assert.throws(() => assessLowConversion([cohort()], Number.NaN));
});
