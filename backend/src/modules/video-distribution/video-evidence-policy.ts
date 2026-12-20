export const MIN_CONSOLIDATED_EXPOSURES = 30;
export const INITIAL_CONVERSION_PRIOR_WEIGHT = 30;

export function hasConsolidatedEvidence(qualifiedExposures: number): boolean {
  if (!Number.isSafeInteger(qualifiedExposures) || qualifiedExposures < 0)
    throw new Error("Invalid qualified exposure count");
  return qualifiedExposures >= MIN_CONSOLIDATED_EXPOSURES;
}

export type ConversionEvidence = {
  contextKey: string;
  opportunities: number;
  conversions: number;
};

function validateEvidence(evidence: ConversionEvidence) {
  if (
    !evidence.contextKey.trim() ||
    !Number.isSafeInteger(evidence.opportunities) ||
    evidence.opportunities < 0 ||
    !Number.isSafeInteger(evidence.conversions) ||
    evidence.conversions < 0 ||
    evidence.conversions > evidence.opportunities
  )
    throw new Error("Invalid conversion evidence");
}

/** The caller supplies matching, non-overlapping cohorts. The approved initial
 * prior can be overridden by a versioned policy; it never counts raw button taps.
 * Opportunities must include confirmed conversions occurring before five seconds;
 * qualified exposure count remains separate for the consolidation threshold.
 */
export function smoothContextualConversion(
  video: ConversionEvidence,
  otherVideos: ConversionEvidence,
  priorWeight: number = INITIAL_CONVERSION_PRIOR_WEIGHT,
): number | null {
  validateEvidence(video);
  validateEvidence(otherVideos);
  if (video.contextKey !== otherVideos.contextKey) throw new Error("Mismatched conversion context");
  if (!Number.isFinite(priorWeight) || priorWeight <= 0) throw new Error("Invalid prior weight");
  if (!otherVideos.opportunities) return null;

  const baseline = otherVideos.conversions / otherVideos.opportunities;
  // Normalize first to avoid overflowing when a configured weight is very large.
  const videoWeight = 1 / (1 + priorWeight / Math.max(video.opportunities, 1));
  if (!video.opportunities) return baseline;
  return videoWeight * (video.conversions / video.opportunities) + (1 - videoWeight) * baseline;
}
