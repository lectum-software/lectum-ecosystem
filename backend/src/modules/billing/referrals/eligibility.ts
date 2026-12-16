export type ReferralMembership = {
  source: "paid" | "courtesy" | "free";
  monthly: boolean;
  hasConfirmedCashPayment: boolean;
  renewalActive: boolean;
  overdue: boolean;
  introductoryTrial: boolean;
};

export const canIssueReferralCode = (membership: ReferralMembership): boolean =>
  membership.source === "paid" &&
  membership.monthly &&
  membership.hasConfirmedCashPayment &&
  membership.renewalActive &&
  !membership.overdue &&
  !membership.introductoryTrial;

export type ReferralRecipient = {
  samePersonAsReferrer: boolean;
  hasEverPaidSubscription: boolean;
  hasEverUsedReferralTrial: boolean;
  courtesy: boolean;
};

export const canReceiveReferralTrial = (recipient: ReferralRecipient): boolean =>
  !recipient.samePersonAsReferrer &&
  !recipient.hasEverPaidSubscription &&
  !recipient.hasEverUsedReferralTrial &&
  !recipient.courtesy;

type ProfessionalValidation = "pending" | "rejected" | "api_approved" | "admin_approved";

export const canStartReferralTrial = (input: {
  registrationComplete: boolean;
  cardSetupConfirmed: boolean;
  validation: ProfessionalValidation;
  trialAlreadyStarted: boolean;
  cancelledBeforeActivation: boolean;
}): boolean =>
  input.registrationComplete &&
  input.cardSetupConfirmed &&
  (input.validation === "api_approved" || input.validation === "admin_approved") &&
  !input.trialAlreadyStarted &&
  !input.cancelledBeforeActivation;

const DAY_MS = 24 * 60 * 60 * 1000;

// Call only with persisted identity/validation and canonical gateway evidence.
// This decision does not replace unique constraints or a transactional credit grant.
export const qualifiesForReferralReward = (input: {
  trialStartedAt: Date;
  firstCashPaymentConfirmedAt: Date;
  canonicalPaymentVerified: boolean;
  cashAmountCents: number;
  coveredByReferral: boolean;
  creditAlreadyGranted: boolean;
}): boolean => {
  const start = input.trialStartedAt.getTime();
  const payment = input.firstCashPaymentConfirmedAt.getTime();
  return (
    Number.isFinite(start) &&
    Number.isFinite(payment) &&
    input.canonicalPaymentVerified &&
    Number.isSafeInteger(input.cashAmountCents) &&
    input.cashAmountCents > 0 &&
    !input.coveredByReferral &&
    !input.creditAlreadyGranted &&
    payment >= start + 30 * DAY_MS &&
    payment <= start + 90 * DAY_MS
  );
};
