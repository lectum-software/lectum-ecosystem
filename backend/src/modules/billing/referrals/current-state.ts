import prisma from "@/infra/database/prisma";
import { isBillingAddressReady } from "@/modules/api/private/psychologist/billing/current/repositories/billing-address-ready";
import { canCloseUnstartedReferral } from "../stripe/referral-cancellation-policy";
import { referralProfessionalApproval } from "./approval-policy";
import { resolveReferralState } from "./current-state-policy";
import { referralCpfConflict } from "./identity-conflict";

/** Authenticated, local read model only. It cannot activate trials or grant access. */
export async function currentReferralState(userId: string) {
  const mode = process.env.STRIPE_ENV;
  const accountId = process.env.STRIPE_ACCOUNT_ID;
  if (!accountId || !["test", "live"].includes(mode ?? "")) return null;
  const profile = await prisma.psychologist_profile.findFirst({
    where: { user_id: userId, deleted: false, user: { deleted: false, role: "psicologo" } },
  });
  if (!profile) return null;
  const scope = { gateway: "stripe", mode: mode!, account_id: accountId };
  const registration = await prisma.professional_referral_registration.findFirst({
    where: { recipient_id: profile.id, ...scope },
  });
  const operation = await prisma.billing_operation.findFirst({
    where: {
      user_id: userId,
      psychologist_id: profile.id,
      ...scope,
      kind: "checkout",
      intent: "subscription",
      referral_selection: { isNot: null },
      ...(registration ? { subscription_id: registration.subscription_id } : {}),
    },
    include: { referral_selection: true },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
  });
  if (!registration && !operation) return null;
  const subscriptionId = registration?.subscription_id ?? operation?.subscription_id;
  const subscription = subscriptionId
    ? await prisma.professional_subscription.findFirst({
        where: {
          id: subscriptionId,
          psychologist_id: profile.id,
          deleted: false,
          gateway: "stripe",
          gateway_mode: mode,
          gateway_account_id: accountId,
        },
      })
    : null;
  const code = await prisma.professional_referral_code.findFirst({
    where: registration
      ? { id: registration.code_id }
      : { code: operation!.referral_selection!.code },
    select: { code: true, owner_id: true },
  });
  const owner = code
    ? await prisma.psychologist_profile.findFirst({
        where: { id: code.owner_id, deleted: false, user: { deleted: false } },
        select: {
          cpf: true,
          professional_first_name: true,
          professional_last_name: true,
          user: { select: { name: true } },
        },
      })
    : null;
  const address = await prisma.billing_address.findFirst({
    where: { user_id: userId, deleted: false },
    orderBy: { updatedAt: "desc" },
  });
  const checks =
    profile.crp_status === "aprovado"
      ? await prisma.professional_registry_check.findMany({
          where: { psychologist_id: profile.id, deleted: false },
          orderBy: { checked_at: "desc" },
          take: 50,
        })
      : [];
  let approved = false;
  try {
    approved = Boolean(
      profile.cpf && profile.crp && referralProfessionalApproval(profile, checks, new Date()),
    );
  } catch {
    /* Legacy incomplete identity is not approval. */
  }
  const adminEnd = subscriptionId
    ? await prisma.admin_activity_log.findFirst({
        where: {
          deleted: false,
          target_type: "psychologist",
          target_id: userId,
          action: "psychologist_referral_trial_ended",
          metadata: { path: ["subscription_id"], equals: subscriptionId },
        },
        select: { id: true },
      })
    : null;
  const renewalAction = subscriptionId
    ? await prisma.professional_referral_action.findFirst({
        where: {
          subscription_id: subscriptionId,
          recipient_id: profile.id,
          actor_type: "user",
          kind: "renewal_cancelled",
        },
        select: { id: true },
      })
    : null;
  const state = resolveReferralState({
    registration,
    operation,
    subscription,
    endedByAdmin: Boolean(adminEnd),
    addressReady: isBillingAddressReady(address),
    whatsappReady: Boolean(profile.whatsapp?.trim()),
    approved,
  });
  const active = state === "active" || state === "active_no_renewal";
  const pending = ["card", "address", "whatsapp", "registry", "processing", "review"].includes(
    state,
  );
  return {
    state,
    block_reason:
      state === "review" &&
      !registration?.trial_started_at &&
      referralCpfConflict(profile.cpf, owner?.cpf ?? null)
        ? ("same_cpf" as const)
        : null,
    subscription_id: subscription?.id ?? null,
    indicator_name: owner
      ? [owner.professional_first_name, owner.professional_last_name].filter(Boolean).join(" ") ||
        owner.user.name
      : null,
    code: code?.code ?? null,
    trial_started_at: active ? (registration?.trial_started_at ?? null) : null,
    trial_ends_at: active ? (registration?.trial_ends_at ?? null) : null,
    amount_cents:
      subscription?.contracted_currency === "BRL" ? subscription.contracted_amount_cents : null,
    renewal_cancelled_by_user: active && Boolean(renewalAction),
    blocks_upgrade: pending || active || state === "payment_review",
    cancel_operation_id:
      pending && operation && canCloseUnstartedReferral(operation, subscription, registration)
        ? operation.id
        : null,
    can_cancel_renewal: state === "active" && subscription?.status === "ativa",
  };
}
