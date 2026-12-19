import prisma from "@/infra/database/prisma";

export const findReferralProfile = (id: string) =>
  prisma.psychologist_profile.findFirst({
    where: {
      OR: [{ id }, { user_id: id }],
      deleted: false,
      user: { deleted: false, role: "psicologo" },
    },
  });

export async function loadReceivedReferral(id: string) {
  const profile = await findReferralProfile(id);
  if (!profile) return null;
  const registration = await prisma.professional_referral_registration.findUnique({
    where: { recipient_id: profile.id },
    include: { code: true, credit: true },
  });
  const operation = await prisma.billing_operation.findFirst({
    where: {
      psychologist_id: profile.id,
      user_id: profile.user_id,
      kind: "checkout",
      intent: "subscription",
      referral_selection: { isNot: null },
      ...(registration ? { subscription_id: registration.subscription_id } : {}),
    },
    include: { referral_selection: true },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
  });
  const code =
    registration?.code ??
    (operation?.referral_selection
      ? await prisma.professional_referral_code.findUnique({
          where: { code: operation.referral_selection.code },
        })
      : null);
  const owner = code
    ? await prisma.psychologist_profile.findFirst({
        where: { id: code.owner_id, deleted: false },
        select: {
          cpf: true,
          professional_first_name: true,
          professional_last_name: true,
          user: { select: { name: true } },
        },
      })
    : null;
  const subscriptionId = registration?.subscription_id ?? operation?.subscription_id;
  const subscription = subscriptionId
    ? await prisma.professional_subscription.findFirst({
        where: { id: subscriptionId, psychologist_id: profile.id, deleted: false },
      })
    : null;
  const logs = subscriptionId
    ? await prisma.admin_activity_log.findMany({
        where: {
          deleted: false,
          target_type: "psychologist",
          target_id: profile.user_id,
          action: {
            in: ["psychologist_referral_checkout_cancelled", "psychologist_referral_trial_ended"],
          },
          metadata: { path: ["subscription_id"], equals: subscriptionId },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, action: true, createdAt: true, reason: true },
      })
    : [];
  const address = await prisma.billing_address.findFirst({
    where: { user_id: profile.user_id, deleted: false },
    orderBy: { updatedAt: "desc" },
  });
  const actions = subscriptionId
    ? await prisma.professional_referral_action.findMany({
        where: {
          subscription_id: subscriptionId,
          recipient_id: profile.id,
          actor_type: "user",
          kind: { in: ["request_cancelled", "renewal_cancelled"] },
        },
        orderBy: { created_at: "desc" },
      })
    : [];
  const checks =
    profile.crp_status === "aprovado"
      ? await prisma.professional_registry_check.findMany({
          where: { psychologist_id: profile.id, deleted: false },
          orderBy: { checked_at: "desc" },
          take: 50,
        })
      : [];
  return {
    profile,
    registration,
    operation,
    code,
    owner,
    subscription,
    logs,
    address,
    actions,
    checks,
  };
}
