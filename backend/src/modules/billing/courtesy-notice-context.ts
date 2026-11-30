import prisma from "@/infra/database/prisma";
import { buildCourtesyNotice, courtesyDaysRemaining } from "./courtesy-notice-policy";

export async function getCourtesyNoticeContext(userId: string, now = new Date()) {
  const subscription = await prisma.professional_subscription.findFirst({
    where: {
      deleted: false,
      source: "admin_grant",
      status: "ativa",
      current_period_end: { gt: now },
      plan: { deleted: false, slug: "profissional" },
      psychologist: {
        deleted: false,
        user: { id: userId, deleted: false, active: true, role: "psicologo" },
      },
    },
    orderBy: [{ current_period_end: "desc" }, { id: "asc" }],
    include: {
      psychologist: {
        include: {
          user: {
            include: {
              notification_preference: true,
              notification_subscriptions: { where: { deleted: false } },
            },
          },
        },
      },
    },
  });
  const days = courtesyDaysRemaining(subscription?.current_period_end ?? null, now);
  if (!subscription?.current_period_end || days === null) return null;
  const contract = await prisma.professional_subscription.findFirst({
    where: {
      psychologist_id: subscription.psychologist_id,
      deleted: false,
      source: { in: ["stripe", "mercadopago"] },
      gateway_subscription_id: { not: null },
      status: { in: ["inativa", "ativa", "inadimplente"] },
      plan: { deleted: false, slug: "profissional" },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
  });
  // A provider ID alone does not prove Stripe setup has completed.
  const setup =
    contract?.source === "stripe" && contract.gateway === "stripe"
      ? await prisma.billing_operation.findFirst({
          where: {
            subscription_id: contract.id,
            user_id: userId,
            gateway: "stripe",
            mode: contract.gateway_mode ?? "",
            account_id: contract.gateway_account_id ?? "",
            intent: "courtesy_renewal",
            kind: "checkout",
            state: "complete",
            scheduled_start_at: subscription.current_period_end,
          },
        })
      : null;
  const legacyCard =
    contract?.source === "mercadopago" && contract.gateway === "mercadopago"
      ? await prisma.payment_method.findFirst({
          where: {
            user_id: userId,
            deleted: false,
            gateway: "mercadopago",
            gateway_token: contract.gateway_subscription_id!,
          },
        })
      : null;
  const scheduled = Boolean(setup || legacyCard);
  const amountCents =
    scheduled &&
    contract?.contracted_currency === "BRL" &&
    contract.contracted_interval === "month" &&
    contract.contracted_interval_count === 1
      ? contract.contracted_amount_cents
      : null;
  return {
    subscription,
    user: subscription.psychologist.user,
    notice: buildCourtesyNotice({
      end: subscription.current_period_end,
      days,
      scheduled,
      amountCents,
    }),
  };
}
