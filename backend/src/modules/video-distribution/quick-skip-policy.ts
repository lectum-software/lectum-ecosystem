export const QUICK_SKIP_WINDOW_MS = 30 * 86_400_000;
export const QUICK_SKIP_MIN_PASSAGES = 100;
export const QUICK_SKIP_MIN_VISITORS = 30;

export type QuickSkipEvidence = {
  passages: number;
  visitors: number;
  skips: number;
  expectedSkips: number;
  comparableContexts: number;
};

// Internal diagnostic only; never a queue or personal-feed eligibility input.
export function assessQuickSkips(evidence: QuickSkipEvidence) {
  const { passages, visitors, skips, expectedSkips, comparableContexts } = evidence;
  if (
    ![passages, visitors, skips, comparableContexts].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    ) ||
    visitors > passages ||
    skips > passages ||
    comparableContexts > passages ||
    !Number.isFinite(expectedSkips) ||
    expectedSkips < 0 ||
    expectedSkips > passages
  )
    throw new Error("Invalid passage monitoring evidence");
  const sufficient =
    passages >= QUICK_SKIP_MIN_PASSAGES &&
    visitors >= QUICK_SKIP_MIN_VISITORS &&
    comparableContexts > 0 &&
    expectedSkips > 0;
  return {
    policyVersion: 1,
    ...evidence,
    status: !sufficient
      ? ("insufficient_data" as const)
      : skips >= 2 * expectedSkips
        ? ("frequent_quick_skips" as const)
        : ("not_flagged" as const),
    skipRate: passages ? skips / passages : null,
    referenceRate: passages ? expectedSkips / passages : null,
  };
}
