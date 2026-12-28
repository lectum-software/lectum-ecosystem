import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hasConsolidatedEvidence,
  INITIAL_CONVERSION_PRIOR_WEIGHT,
  smoothContextualConversion,
} from "./video-evidence-policy";

const cohort = (opportunities: number, conversions: number, contextKey = "home:theme-a") => ({
  opportunities,
  conversions,
  contextKey,
});

test("approved initial prior equals thirty opportunities and remains configurable", () => {
  assert.equal(INITIAL_CONVERSION_PRIOR_WEIGHT, 30);
  const video = cohort(2, 1);
  const context = cohort(100, 5);
  assert.equal(
    smoothContextualConversion(video, context),
    smoothContextualConversion(video, context, 30),
  );
  assert.ok(Math.abs(smoothContextualConversion(video, context)! - 2.5 / 32) < 1e-12);
  assert.ok(
    smoothContextualConversion(video, context, 60)! < smoothContextualConversion(video, context)!,
  );
  assert.equal(hasConsolidatedEvidence(2), false);
  assert.equal(smoothContextualConversion(video, cohort(0, 0)), null);
});

test("thirty qualified exposures establish sample eligibility, not performance", () => {
  assert.equal(hasConsolidatedEvidence(0), false);
  assert.equal(hasConsolidatedEvidence(29), false);
  assert.equal(hasConsolidatedEvidence(30), true);
  assert.equal(hasConsolidatedEvidence(31), true);
  for (const value of [-1, 29.5, NaN, Infinity])
    assert.throws(() => hasConsolidatedEvidence(value));
});

test("one conversion in two opportunities is pulled toward context, not crowned at fifty percent", () => {
  const score = smoothContextualConversion(cohort(2, 1), cohort(100, 5), 30);
  assert.notEqual(score, null);
  assert.ok(score! > 0.05 && score! < 0.1);
});

test("more evidence reduces the influence of the same contextual prior", () => {
  const small = smoothContextualConversion(cohort(2, 1), cohort(100, 5), 30)!;
  const large = smoothContextualConversion(cohort(200, 100), cohort(100, 5), 30)!;
  assert.ok(large > small && large < 0.5);
});

test("missing context is unknown, while measured zero conversion is valid", () => {
  assert.equal(smoothContextualConversion(cohort(2, 1), cohort(0, 0), 30), null);
  assert.equal(smoothContextualConversion(cohort(0, 0), cohort(100, 5), 30), 0.05);
  assert.equal(smoothContextualConversion(cohort(10, 0), cohort(100, 0), 30), 0);
});

test("early confirmed contact is an opportunity but cannot manufacture thirty qualified exposures", () => {
  assert.ok(smoothContextualConversion(cohort(1, 1), cohort(100, 5), 30)! > 0.05);
  assert.equal(hasConsolidatedEvidence(0), false);
});

test("context and counters are validated without silently pooling unrelated themes", () => {
  assert.throws(() =>
    smoothContextualConversion(cohort(10, 1), cohort(100, 5, "community:theme-b"), 30),
  );
  for (const input of [cohort(-1, 0), cohort(1, 2), cohort(1.5, 1), cohort(10, NaN)])
    assert.throws(() => smoothContextualConversion(input, cohort(100, 5), 30));
  for (const weight of [0, -1, NaN, Infinity])
    assert.throws(() => smoothContextualConversion(cohort(10, 1), cohort(100, 5), weight));
  const score = smoothContextualConversion(cohort(10, 1), cohort(100, 5), Number.MAX_VALUE)!;
  assert.ok(Number.isFinite(score) && score >= 0 && score <= 1);
});
