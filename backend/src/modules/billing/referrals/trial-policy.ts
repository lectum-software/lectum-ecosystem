import type { professional_referral_registration } from "@/external/generated/prisma/client";

export const REFERRAL_DAY_MS = 86_400_000;
export const REFERRAL_TERMS_VERSION = "professional-referrals-v1";

type Trial = Pick<
  professional_referral_registration,
  | "state"
  | "trial_started_at"
  | "trial_ends_at"
  | "qualification_ends_at"
  | "validation_source"
  | "validation_reference"
>;

export const validReferralTrial = (trial: Trial) => {
  const start = trial.trial_started_at?.getTime();
  return Boolean(
    Number.isFinite(start) &&
      trial.trial_ends_at?.getTime() === Number(start) + 30 * REFERRAL_DAY_MS &&
      trial.qualification_ends_at?.getTime() === Number(start) + 90 * REFERRAL_DAY_MS &&
      ["api_approved", "admin_approved"].includes(trial.validation_source ?? "") &&
      trial.validation_reference?.trim(),
  );
};

// A malformed or incomplete registration cannot authorize collection, even with the feature off.
export const referralBlocksCollection = (trial: Trial, now = new Date()) =>
  !Number.isFinite(now.getTime()) ||
  !["trial", "expired", "cancelled", "qualified"].includes(trial.state) ||
  !validReferralTrial(trial) ||
  trial.trial_ends_at!.getTime() > now.getTime();

export const referralReminderDue = (trial: Trial, renewalActive: boolean, now = new Date()) =>
  renewalActive &&
  trial.state === "trial" &&
  validReferralTrial(trial) &&
  now.getTime() >= trial.trial_ends_at!.getTime() - 3 * REFERRAL_DAY_MS &&
  now.getTime() < trial.trial_ends_at!.getTime();
