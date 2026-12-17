import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";

type HistoryFilter = "all" | "pending" | "earned" | "closed";
function historyFilter(
  filter: HistoryFilter,
  now: Date,
): Prisma.professional_referral_registrationWhereInput {
  if (filter === "earned") return { credit: { isNot: null } };
  if (filter === "closed")
    return {
      credit: { is: null },
      OR: [{ state: { in: ["rejected", "expired"] } }, { qualification_ends_at: { lt: now } }],
    };
  if (filter === "pending")
    return {
      credit: { is: null },
      state: { notIn: ["rejected", "expired"] },
      OR: [{ qualification_ends_at: null }, { qualification_ends_at: { gte: now } }],
    };
  return {};
}

export class ReferralDashboardRepository {
  async codeOwner(code: string) {
    const entry = await prisma.professional_referral_code.findUnique({
      where: { code },
      select: { owner_id: true },
    });
    if (!entry) return null;
    return prisma.psychologist_profile.findFirst({
      where: {
        id: entry.owner_id,
        deleted: false,
        user: {
          active: true,
          deleted: false,
          confirmed: true,
          role: "psicologo",
          account_status: "active",
        },
      },
      select: { id: true, user_id: true },
    });
  }

  profile(userId: string) {
    return prisma.psychologist_profile.findFirst({
      where: {
        user_id: userId,
        deleted: false,
        user: {
          active: true,
          deleted: false,
          confirmed: true,
          role: "psicologo",
          account_status: "active",
        },
      },
      select: { id: true },
    });
  }

  async history(
    profileId: string,
    page: number,
    mode: string,
    accountId: string,
    filter: HistoryFilter = "all",
    now = new Date(),
  ) {
    const where = {
      referrer_id: profileId,
      gateway: "stripe",
      mode,
      account_id: accountId,
      ...historyFilter(filter, now),
    };
    const rows = await prisma.professional_referral_registration.findMany({
      where,
      orderBy: [{ registered_at: "desc" }, { id: "desc" }],
      skip: (page - 1) * 20,
      take: 21,
      select: {
        id: true,
        recipient_id: true,
        state: true,
        registered_at: true,
        qualification_ends_at: true,
        credit: {
          select: {
            granted_at: true,
            application: { select: { state: true, period_start: true, period_end: true } },
          },
        },
      },
    });
    const names = await prisma.psychologist_profile.findMany({
      where: {
        id: { in: rows.map((row) => row.recipient_id) },
        deleted: false,
        user: { deleted: false },
      },
      select: { id: true, user: { select: { name: true } } },
    });
    return {
      page,
      has_more: rows.length > 20,
      items: rows.slice(0, 20).map((row) => ({
        id: row.id,
        registered_at: row.registered_at.toISOString(),
        earned_at: row.credit?.granted_at.toISOString() ?? null,
        name: names.find((entry) => entry.id === row.recipient_id)?.user.name ?? "Participante",
        status: row.credit
          ? "earned"
          : ["rejected", "expired"].includes(row.state) ||
              (row.qualification_ends_at && row.qualification_ends_at < now)
            ? "closed"
            : ["pending_validation", "activating"].includes(row.state)
              ? "pending"
              : "trial",
        benefit: row.credit
          ? row.credit.application?.state === "applied"
            ? "applied"
            : "earned"
          : null,
        period_start:
          row.credit?.application?.state === "applied"
            ? row.credit.application.period_start.toISOString()
            : null,
        period_end:
          row.credit?.application?.state === "applied"
            ? row.credit.application.period_end.toISOString()
            : null,
      })),
    };
  }

  async summary(profileId: string, mode: string, accountId: string, now = new Date()) {
    const scope = { gateway: "stripe", mode, account_id: accountId };
    const registration = { ...scope, referrer_id: profileId };
    const credit = { owner_id: profileId, registration: { is: registration } };
    const [pending, earned, used] = await prisma.$transaction(
      [
        prisma.professional_referral_registration.count({
          where: { ...registration, ...historyFilter("pending", now) },
        }),
        prisma.professional_referral_credit.count({ where: credit }),
        prisma.professional_referral_application.count({
          where: { ...scope, owner_id: profileId, state: "applied", credit: { is: credit } },
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    return { pending, available: Math.max(0, earned - used), used };
  }

  async contract(profileId: string, mode: string, accountId: string) {
    const rows = await prisma.professional_subscription.findMany({
      where: {
        psychologist_id: profileId,
        deleted: false,
        status: "ativa",
        source: "stripe",
        gateway: "stripe",
        gateway_mode: mode,
        gateway_account_id: accountId,
        current_period_end: { gt: new Date() },
      },
      take: 2,
    });
    return rows.length === 1 ? rows[0] : null;
  }

  code(profileId: string) {
    return prisma.professional_referral_code.findUnique({
      where: { owner_id: profileId },
      select: { code: true },
    });
  }

  coverage(profileId: string, subscriptionId: string, mode: string, accountId: string) {
    const now = new Date();
    return prisma.professional_referral_application.findFirst({
      where: {
        owner_id: profileId,
        subscription_id: subscriptionId,
        gateway: "stripe",
        mode,
        account_id: accountId,
        state: "applied",
        charged_cents: 0,
        period_start: { lte: now },
        period_end: { gt: now },
      },
    });
  }
}
