import type { PrismaClient } from "@/external/generated/prisma/client";
import { generateReferralCode, referralCodePrefix } from "./code-format";
import { eligibleStripeReferrer, type ReferralMembershipEvidence } from "./membership-policy";
import { ReferralConflictError } from "./repository";

export class ReferralCodeRepository {
  constructor(
    private readonly db: PrismaClient,
    private readonly makeCode = generateReferralCode,
  ) {}

  async issue(input: {
    userId: string;
    subscriptionId: string;
    expectedRevision: Date;
    evidence: ReferralMembershipEvidence;
  }) {
    return this.db.$transaction(async (tx) => {
      const snapshot = await tx.professional_subscription.findUnique({
        where: { id: input.subscriptionId },
      });
      if (!snapshot) throw new ReferralConflictError();
      // Match checkout's profile -> subscription lock order and serialize permanent code creation.
      await tx.$queryRaw`SELECT id FROM psychologist_profiles WHERE id = ${snapshot.psychologist_id} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM professional_subscriptions WHERE id = ${input.subscriptionId} FOR UPDATE`;
      const local = await tx.professional_subscription.findUnique({
        where: { id: input.subscriptionId },
      });
      const profile = await tx.psychologist_profile.findFirst({
        include: { user: { select: { name: true } } },
        where: {
          id: snapshot.psychologist_id,
          user_id: input.userId,
          deleted: false,
          user: { active: true, deleted: false, role: "psicologo" },
        },
      });
      if (
        !local ||
        !profile ||
        local.psychologist_id !== profile.id ||
        local.updatedAt.getTime() !== input.expectedRevision.getTime()
      )
        throw new ReferralConflictError();
      const { identity } = input.evidence;
      const scope = { gateway: "stripe", mode: identity.mode, account_id: identity.accountId };
      const customer = await tx.billing_customer.findFirst({
        where: {
          ...scope,
          user_id: input.userId,
          external_customer_id: input.evidence.customerId,
          state: "ready",
        },
      });
      const price = local.price_version_id
        ? await tx.billing_price_version.findFirst({
            where: {
              ...scope,
              id: local.price_version_id,
              plan_id: local.plan_id,
              external_price_id: input.evidence.priceId,
              amount_cents: local.contracted_amount_cents ?? -1,
              currency: "BRL",
              interval: "month",
              interval_count: 1,
            },
          })
        : null;
      const now = new Date();
      const coverage = await tx.professional_referral_application.findFirst({
        where: {
          ...scope,
          owner_id: profile.id,
          subscription_id: local.id,
          state: "applied",
          charged_cents: 0,
          period_start: { lte: now },
          period_end: { gt: now },
        },
      });
      if (!customer || !price || !eligibleStripeReferrer(local, input.evidence, coverage, now))
        throw new ReferralConflictError();
      // Do not require an active sales offer or create/replace the member's existing subscription.
      const existing = await tx.professional_referral_code.findUnique({
        where: { owner_id: profile.id },
      });
      if (existing) return existing;
      const name = profile.professional_first_name?.trim() || profile.user.name;
      // Serialize allocations sharing a prefix; a collision never aborts this transaction.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`referral-code:${referralCodePrefix(name)}`}, 0))::text`;
      for (let attempt = 0; attempt < 20; attempt++) {
        const code = this.makeCode(name);
        if (await tx.professional_referral_code.findUnique({ where: { code } })) continue;
        return tx.professional_referral_code.create({ data: { owner_id: profile.id, code } });
      }
      throw new ReferralConflictError();
    });
  }
}
