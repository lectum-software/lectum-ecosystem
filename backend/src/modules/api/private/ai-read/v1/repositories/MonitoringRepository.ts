import { Prisma } from "@/external/generated/prisma/client";
import { hasRequiredPublishingFields } from "@/modules/api/private/psychologist/free-profile/use-cases/services/profile-validation";
import prisma from "@/modules/muse-capture/database";
import { buildProfessionalFullDisplayName } from "@/utils/professional-name";
import { parseStoredCrp } from "@/utils/professional-registry";
import { activeSubscriptionPeriodWhere } from "@/utils/subscription-entitlement";
import { localTimestamp } from "../use-cases/analytics";
import type { monitoringPeriods } from "../validator/monitoring";
import { monitoringMetrics } from "./monitoring-metrics";
import { socialSharing } from "./social-sharing";

type Periods = ReturnType<typeof monitoringPeriods>;
const timestamp = (date: Date | null) => (date ? localTimestamp(date) : null);
const profileSelect = {
  social_sharing_authorized: true,
  instagram_collaboration_requested: true,
  instagram_username: true,
  social_sharing_confirmed_at: true,
  deleted: true,
  published: true,
  professional_first_name: true,
  professional_last_name: true,
  crp: true,
  cfp_verified_at: true,
  video_url: true,
  modality: true,
  target_audience: true,
  gender: true,
  cpf: true,
  birthdate: true,
  professional_address_city: true,
  professional_address_state: true,
  id: true,
} as const;
export class MonitoringRepository {
  async read(after: string | null, asOf: string, limit: number, periods: Periods, id?: string) {
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
        await tx.$executeRaw`SET LOCAL statement_timeout = '10s'`;
        return this.readInTransaction(tx, after, asOf, limit, periods, id);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 30000,
        maxWait: 5000,
      },
    );
  }
  async snapshot(asOf: string, periods: Periods) {
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
        await tx.$executeRaw`SET LOCAL statement_timeout = '10s'`;
        const items: Awaited<ReturnType<MonitoringRepository["readInTransaction"]>>["items"] = [];
        let after: string | null = null;
        let more = true;
        while (more) {
          const batch = await this.readInTransaction(tx, after, asOf, 100, periods);
          items.push(...batch.items);
          after = batch.after;
          more = batch.more;
        }
        return items;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 60000,
        maxWait: 5000,
      },
    );
  }
  private async readInTransaction(
    tx: Prisma.TransactionClient,
    after: string | null,
    asOf: string,
    limit: number,
    periods: Periods,
    id?: string,
  ) {
    const observedAt = new Date().toISOString();
    const records = await tx.user.findMany({
      where: {
        role: "psicologo",
        createdAt: { lte: new Date(asOf) },
        ...(id ? { id } : after ? { id: { gt: after } } : {}),
      },
      orderBy: { id: "asc" },
      take: id ? 1 : limit + 1,
      select: {
        id: true,
        name: true,
        active: true,
        deleted: true,
        account_status: true,
        createdAt: true,
        psychologist_profile: { select: profileSelect },
        psychologist_specialties: {
          where: { deleted: false, specialty: { deleted: false, active: true } },
          select: { specialty_id: true },
        },
        psychologist_services: {
          where: { deleted: false, service: { deleted: false, active: true } },
          select: { service_id: true },
        },
        psychologist_approaches: {
          where: { deleted: false, approach: { deleted: false, active: true } },
          select: { approach_id: true },
        },
      },
    });
    const items = [];
    for (const u of records.slice(0, limit)) {
      const p = u.psychologist_profile;
      if (u.deleted || !u.active || u.account_status !== "active" || p?.deleted) {
        items.push({
          psychologist_code: u.id,
          unavailable: true,
          reason: "account_unavailable",
        });
        continue;
      }
      const profile = p
        ? (() => {
            const crp = parseStoredCrp(p.crp);
            const audience = Array.isArray(p.target_audience)
              ? p.target_audience.filter((v): v is string => typeof v === "string" && v.length > 0)
              : [];
            const missing = Object.entries({
              professional_name: Boolean(u.name),
              presentation_video: Boolean(p.video_url?.trim()),
              modality: Boolean(p.modality),
              specialties: u.psychologist_specialties.length > 0,
              services: u.psychologist_services.length > 0,
              approaches: u.psychologist_approaches.length > 0,
              audience: audience.length > 0,
              professional_registration: Boolean(crp.crp_region && crp.crp_number),
              service_region: Boolean(p.professional_address_city && p.professional_address_state),
            })
              .filter(([, present]) => !present)
              .map(([category]) => category);
            const complete = hasRequiredPublishingFields(
              {
                name: u.name,
                modality:
                  p.modality === "online" || p.modality === "presencial" || p.modality === "hibrido"
                    ? p.modality
                    : null,
                specialty_ids: u.psychologist_specialties.map((v) => v.specialty_id),
                service_ids: u.psychologist_services.map((v) => v.service_id),
                approach_ids: u.psychologist_approaches.map((v) => v.approach_id),
                target_audience: audience,
                gender: p.gender,
                cpf: p.cpf,
                birthdate: p.birthdate,
                crp_region: crp.crp_region,
                crp_number: crp.crp_number,
                address: {
                  city: p.professional_address_city,
                  state: p.professional_address_state,
                  street: null,
                  number: null,
                  complement: null,
                  district: null,
                  zip: null,
                },
              },
              p,
            );
            return {
              profile_complete: complete,
              profile_public_active: p.published,
              rule_version: "free-profile-publishing-v1",
              missing_public_categories: missing,
              private_requirements_disclosed: false,
              completion_is_not_publication: true,
            };
          })()
        : {
            profile_complete: false,
            profile_public_active: false,
            rule_version: "free-profile-publishing-v1",
            missing_public_categories: ["profile"],
            private_requirements_disclosed: false,
            completion_is_not_publication: true,
          };
      const subscriptionSelect = {
        status: true,
        source: true,
        createdAt: true,
        current_period_end: true,
        contracted_interval: true,
        contracted_interval_count: true,
        plan: { select: { name: true, slug: true, interval: true } },
      } as const;
      const base = { psychologist: { user_id: u.id }, deleted: false };
      const paid = await tx.professional_subscription.findFirst({
        where: {
          ...base,
          ...activeSubscriptionPeriodWhere(),
          plan: { deleted: false, active: true, slug: { not: "gratuito" } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: subscriptionSelect,
      });
      const active =
        paid ??
        (await tx.professional_subscription.findFirst({
          where: {
            ...base,
            ...activeSubscriptionPeriodWhere(),
            plan: { deleted: false, active: true },
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: subscriptionSelect,
        }));
      const subscription =
        active ??
        (await tx.professional_subscription.findFirst({
          where: base,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: subscriptionSelect,
        }));
      const [activity] = await tx.$queryRaw<Array<{ at: Date | null }>>`
          SELECT max(d) AS at FROM (
            SELECT occurred_at AT TIME ZONE 'UTC' AS d FROM page_view_events WHERE user_id=${u.id} AND NOT deleted
            UNION ALL SELECT last_seen_at AT TIME ZONE 'UTC' FROM visitor_sessions WHERE user_id=${u.id} AND NOT deleted
          ) a WHERE d <= now()`;
      items.push({
        psychologist_code: u.id,
        unavailable: false,
        public_name: p?.published
          ? buildProfessionalFullDisplayName({
              firstName: p.professional_first_name,
              lastName: p.professional_last_name,
              fallbackName: u.name,
            })
          : null,
        public_crp: p?.published ? p.crp : null,
        account_created_at: timestamp(u.createdAt),
        registry_verified_at: timestamp(p?.cfp_verified_at ?? null),
        social_sharing: socialSharing(p),
        profile,
        subscription: subscription
          ? {
              plan_name: subscription.plan.name,
              plan_slug: subscription.plan.slug,
              billing_interval: subscription.contracted_interval ?? subscription.plan.interval,
              billing_interval_count: subscription.contracted_interval_count,
              billing_interval_source: subscription.contracted_interval
                ? "subscription_record"
                : "plan_catalog",
              status: subscription.status,
              selection: active
                ? "current_entitlement"
                : "latest_record_without_current_entitlement",
              record_created_at: timestamp(subscription.createdAt),
              current_period_end: timestamp(subscription.current_period_end),
              renewal_at: null,
              renewal_reason: "period_end_is_not_a_confirmed_renewal",
              cancellation_recorded: subscription.status === "cancelada",
              cancellation_scheduled_at: null,
              cancellation_schedule_reason: "not_recorded_separately",
              source: subscription.source,
            }
          : null,
        last_observed_activity: {
          at: timestamp(activity.at),
          source: "authenticated_page_views_and_visitor_sessions",
          coverage: "observed_only_not_login_or_inactivity_proof",
        },
        ...(await monitoringMetrics(tx, u.id, periods)),
      });
    }
    return {
      items,
      more: records.length > limit,
      after: records[Math.min(limit, records.length) - 1]?.id ?? null,
      observedAt,
    };
  }
}
