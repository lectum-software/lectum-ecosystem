import {
  type ConversionEvidence,
  INITIAL_CONVERSION_PRIOR_WEIGHT,
  smoothContextualConversion,
} from "./video-evidence-policy";
import { smoothAuxiliaryInterest, type VideoInterestEvidence } from "./video-interest-policy";

export type VideoPerformanceEvidence = {
  conversion: ConversionEvidence;
  interest: VideoInterestEvidence;
};

/** Cohorts share attribution, denominator and context; the independent reference
 * excludes every candidate. Auxiliary points never enter the contact counter.
 */
export function rankVideosByPerformance(
  videos: readonly (VideoPerformanceEvidence & { videoId: string })[],
  reference: VideoPerformanceEvidence,
  priorWeight = INITIAL_CONVERSION_PRIOR_WEIGHT,
): string[] {
  const validateCohort = (evidence: VideoPerformanceEvidence) => {
    if (
      evidence.conversion.contextKey !== evidence.interest.contextKey ||
      evidence.conversion.opportunities !== evidence.interest.opportunities
    )
      throw new Error("Mismatched performance cohort");
  };
  validateCohort(reference);
  smoothAuxiliaryInterest(reference.interest, reference.interest, priorWeight);
  const ordered = videos
    .map((video, index) => {
      validateCohort(video);
      return {
        video,
        index,
        score: smoothAuxiliaryInterest(video.interest, reference.interest, priorWeight),
      };
    })
    .sort((a, b) => {
      if (a.score !== null && b.score !== null && a.score !== b.score) return b.score - a.score;
      return a.index - b.index;
    });
  return rankVideosByConversion(
    ordered.map(({ video }) => video),
    reference.conversion,
    priorWeight,
  );
}

export type RankedVideoEvidence = {
  videoId: string;
  conversion: ConversionEvidence;
};

/** Input order is the server's auxiliary-interest order, not post engagement.
 * The reference cohort must exclude ALL candidates, so every candidate uses
 * the same independent baseline. Exploration remains a separate selection gate.
 */
export function rankVideosByConversion(
  auxiliaryOrder: readonly RankedVideoEvidence[],
  reference: ConversionEvidence,
  priorWeight = INITIAL_CONVERSION_PRIOR_WEIGHT,
): string[] {
  // Validate even an empty candidate list without inventing an observation.
  smoothContextualConversion(
    { contextKey: reference.contextKey, opportunities: 0, conversions: 0 },
    reference,
    priorWeight,
  );
  const ids = new Set<string>();
  const ranked = auxiliaryOrder.map((video, index) => {
    if (!video.videoId.trim() || ids.has(video.videoId))
      throw new Error("Invalid ranking identity");
    ids.add(video.videoId);
    return {
      videoId: video.videoId,
      index,
      conversion: smoothContextualConversion(video.conversion, reference, priorWeight),
    };
  });
  // All scores are unknown together when the common reference has no evidence.
  ranked.sort((a, b) => {
    if (a.conversion !== null && b.conversion !== null) {
      const difference = b.conversion - a.conversion;
      if (difference !== 0) return difference;
    }
    return a.index - b.index;
  });
  return ranked.map((video) => video.videoId);
}
