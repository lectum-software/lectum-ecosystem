import { referralCodePattern } from "@/modules/billing/referrals/code-format";
import {
  issueStripeReferralCode,
  readStripeReferralMembership,
} from "@/modules/billing/referrals/code-service";
import { eligibleStripeReferrer } from "@/modules/billing/referrals/membership-policy";
import { StripeBillingError } from "@/modules/billing/stripe/policy";
import type { IReferralsDTO } from "../DTOs/IReferralsDTO";
import { ReferralDashboardRepository } from "../repositories/ReferralDashboardRepository";

const repository = new ReferralDashboardRepository();
const enabled = () =>
  process.env.BILLING_REFERRALS_ENABLED === "true" &&
  process.env.BILLING_REFERRAL_CHECKOUT_ENABLED === "true";

const availabilityDependencies = {
  context,
  enabled,
  repository,
  readStripeReferralMembership,
  eligibleStripeReferrer,
};

// Read-only preflight. Registration still validates recipient eligibility atomically.
export async function checkCode(data: IReferralsDTO, dependencies = availabilityDependencies) {
  const { context, enabled, repository, readStripeReferralMembership, eligibleStripeReferrer } =
    dependencies;
  const { profile, mode, accountId } = await context(data);
  const code = data.b?.code.trim().toUpperCase() ?? "";
  if (
    !enabled() ||
    !["test", "live"].includes(mode) ||
    !accountId ||
    !referralCodePattern.test(code)
  )
    return { available: false };
  const owner = await repository.codeOwner(code);
  if (!owner || owner.id === profile.id) return { available: false };
  const local = await repository.contract(owner.id, mode, accountId);
  if (!local) return { available: false };
  try {
    const membership = await readStripeReferralMembership(owner.user_id, local.id);
    return {
      available: eligibleStripeReferrer(
        local,
        membership.evidence,
        await repository.coverage(owner.id, local.id, mode, accountId),
      ),
    };
  } catch {
    // An unavailable provider is not evidence that the code is invalid.
    throw new StripeBillingError("billing_referral_unavailable", 503);
  }
}
async function context(data: IReferralsDTO) {
  if (data.auth?.role !== "psicologo" || !data.auth.id)
    throw new StripeBillingError("role_not_authorized", 403);
  const profile = await repository.profile(data.auth.id);
  if (!profile) throw new StripeBillingError("role_not_authorized", 403);
  return {
    profile,
    mode: process.env.STRIPE_ENV ?? "",
    accountId: process.env.STRIPE_ACCOUNT_ID ?? "",
  };
}

export async function show(data: IReferralsDTO) {
  const { profile, mode, accountId } = await context(data);
  const scopeValid = ["test", "live"].includes(mode) && Boolean(accountId);
  const history = scopeValid
    ? await repository.history(profile.id, data.q?.page ?? 1, mode, accountId, data.q?.filter)
    : { page: 1, has_more: false, items: [] };
  // Filtering private history needs ownership/scope validation, not a Stripe round trip.
  if (data.q?.history_only === "true") return { history };
  const code = await repository.code(profile.id);
  let eligible = false;
  let verificationUnavailable = false;
  if (enabled() && scopeValid) {
    const local = await repository.contract(profile.id, mode, accountId);
    if (local) {
      try {
        const membership = await readStripeReferralMembership(data.auth.id!, local.id);
        eligible = eligibleStripeReferrer(
          local,
          membership.evidence,
          await repository.coverage(profile.id, local.id, mode, accountId),
        );
      } catch {
        verificationUnavailable = true;
      }
    }
  }
  return {
    enabled: enabled() && scopeValid,
    eligible,
    verification_unavailable: verificationUnavailable,
    code: code?.code ?? null,
    summary: scopeValid
      ? await repository.summary(profile.id, mode, accountId)
      : { pending: 0, available: 0, used: 0 },
    history,
  };
}

export async function issue(data: IReferralsDTO) {
  const { profile, mode, accountId } = await context(data);
  if (!enabled() || !["test", "live"].includes(mode) || !accountId)
    throw new StripeBillingError("billing_referral_unavailable", 409);
  const local = await repository.contract(profile.id, mode, accountId);
  if (!local) throw new StripeBillingError("billing_referral_unavailable", 409);
  const result = await issueStripeReferralCode(data.auth.id!, local.id);
  return { code: result.code };
}
