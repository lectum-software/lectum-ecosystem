export const LOW_CONVERSION_WINDOW_MS = 30 * 86_400_000;
export const LOW_CONVERSION_MIN_OPPORTUNITIES = 100;
export const LOW_CONVERSION_MIN_EXPECTED = 5;

export type MonitoringCohort = {
  contextKey: string;
  qualified: number;
  opportunities: number;
  conversions: number;
  referenceOpportunities: number;
  referenceConversions: number;
};

// Diagnostic only: this decision is never an input to the professional queue.
export function assessLowConversion(cohorts: readonly MonitoringCohort[], globalResults: number) {
  const validCount = (value: number) => Number.isSafeInteger(value) && value >= 0;
  if (
    !validCount(globalResults) ||
    new Set(cohorts.map((row) => row.contextKey)).size !== cohorts.length
  )
    throw new Error("Invalid monitoring evidence");
  let qualified = 0;
  let comparableQualified = 0;
  let observed = 0;
  let expected = 0;
  let comparableContexts = 0;
  for (const row of cohorts) {
    if (
      !row.contextKey ||
      row.contextKey.length > 128 ||
      ![
        row.qualified,
        row.opportunities,
        row.conversions,
        row.referenceOpportunities,
        row.referenceConversions,
      ].every(validCount) ||
      row.qualified > row.opportunities ||
      row.conversions > row.opportunities ||
      row.referenceConversions > row.referenceOpportunities
    )
      throw new Error("Invalid monitoring cohort");
    qualified += row.qualified;
    if (row.referenceOpportunities < LOW_CONVERSION_MIN_OPPORTUNITIES) continue;
    comparableContexts++;
    comparableQualified += row.qualified;
    observed += row.conversions;
    expected += (row.opportunities * row.referenceConversions) / row.referenceOpportunities;
  }
  if (![qualified, comparableQualified, observed].every(validCount) || !Number.isFinite(expected))
    throw new Error("Monitoring aggregate overflow");
  // Results without video attribution must not make a successful professional look unsuccessful.
  const creditedResults = Math.max(observed, globalResults);
  const sufficient =
    comparableQualified >= LOW_CONVERSION_MIN_OPPORTUNITIES &&
    expected >= LOW_CONVERSION_MIN_EXPECTED;
  return {
    policyVersion: 1,
    status: !sufficient
      ? ("insufficient_data" as const)
      : creditedResults < expected / 2
        ? ("low_conversion" as const)
        : ("not_flagged" as const),
    qualified,
    comparableQualified,
    comparableContexts,
    attributedResults: observed,
    globalResults,
    creditedResults,
    expectedResults: expected,
  };
}
