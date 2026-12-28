import { type RetentionInterval, retentionInterest } from "./retention-policy";
import { INITIAL_CONVERSION_PRIOR_WEIGHT } from "./video-evidence-policy";

export const VIDEO_SIGNAL_POLICY_VERSION = "2026-12-20-v1";
export const VIDEO_ACTION_WEIGHTS = Object.freeze({
  useful: 0.1,
  save: 0.2,
  profileVisit: 0.2,
  share: 0.3,
  favoriteProfessional: 0.6,
  validWhatsapp: 1,
});

export type AuxiliaryAction = Exclude<keyof typeof VIDEO_ACTION_WEIGHTS, "validWhatsapp">;
export type RetentionTier = 0 | 25 | 50 | 75 | 100;
export const VIDEO_RETENTION_WEIGHTS = Object.freeze({ 0: 0, 25: 0.1, 50: 0.2, 75: 0.3, 100: 0.4 });

export function retentionSignal(intervals: readonly RetentionInterval[], durationMs: number) {
  const retention = retentionInterest(intervals, durationMs);
  const fraction = retention.watchedFraction;
  const tier: RetentionTier =
    fraction >= 1 ? 100 : fraction >= 0.75 ? 75 : fraction >= 0.5 ? 50 : fraction >= 0.25 ? 25 : 0;
  return { ...retention, tier, weight: VIDEO_RETENTION_WEIGHTS[tier] };
}

// Trusted, deduplicated evidence from one cohort. Each action counts at most
// once per opportunity; retention buckets are exclusive highest attained tiers.
export type VideoInterestEvidence = {
  contextKey: string;
  opportunities: number;
  actions: Readonly<Record<AuxiliaryAction, number>>;
  retention: Readonly<Record<Exclude<RetentionTier, 0>, number>>;
};

export function auxiliaryInterestRate(evidence: VideoInterestEvidence): number | null {
  const { opportunities } = evidence;
  if (!evidence.contextKey.trim() || !Number.isSafeInteger(opportunities) || opportunities < 0)
    throw new Error("Invalid interest evidence");
  const validCount = (count: number) => {
    if (!Number.isSafeInteger(count) || count < 0 || count > opportunities)
      throw new Error("Invalid interest count");
    return count;
  };
  let score = 0;
  for (const action of [
    "useful",
    "save",
    "profileVisit",
    "share",
    "favoriteProfessional",
  ] as const) {
    const count = validCount(evidence.actions[action]);
    if (opportunities) score += (count / opportunities) * VIDEO_ACTION_WEIGHTS[action];
  }
  let remaining = opportunities;
  for (const tier of [25, 50, 75, 100] as const) {
    const count = validCount(evidence.retention[tier]);
    if (count > remaining) throw new Error("Overlapping retention tiers");
    remaining -= count;
    if (opportunities) score += (count / opportunities) * VIDEO_RETENTION_WEIGHTS[tier];
  }
  return opportunities ? score : null;
}

export function smoothAuxiliaryInterest(
  video: VideoInterestEvidence,
  reference: VideoInterestEvidence,
  priorWeight = INITIAL_CONVERSION_PRIOR_WEIGHT,
): number | null {
  const rate = auxiliaryInterestRate(video);
  const baseline = auxiliaryInterestRate(reference);
  if (video.contextKey !== reference.contextKey) throw new Error("Mismatched interest context");
  if (!Number.isFinite(priorWeight) || priorWeight <= 0) throw new Error("Invalid interest prior");
  if (baseline === null) return null;
  if (rate === null) return baseline;
  const videoWeight = 1 / (1 + priorWeight / video.opportunities);
  return videoWeight * rate + (1 - videoWeight) * baseline;
}
