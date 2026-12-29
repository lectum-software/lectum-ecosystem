import { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/modules/muse-capture/database";
import { recordMuseSignal } from "@/modules/video-measurement/operational-signals";
import type { deriveMeasurement } from "@/modules/video-measurement/policy";
import type { DeliveryEvidence } from "@/modules/video-measurement/summary";
import { MuseError } from "../DTOs";
import { projectFeedMetrics } from "../use-cases/feed-metrics";
import { mergeFeedMetrics } from "../use-cases/merge-feed-metrics";
import type { FeedQuery } from "../validator/feed";
export type FeedGroup = "video" | "psychologist";
export class FeedRepository {
  async read(q: FeedQuery, group: FeedGroup, asOf: string, after: string | null) {
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
        await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
        const summaries = new Map<
          string,
          {
            id: string;
            summary: ReturnType<typeof projectFeedMetrics>;
            dimensions: Map<string, { metadata: object; deliveries: number }>;
          }
        >();
        let deliveryAfter: string | null = null;
        let more = false;
        const timer = setTimeout(() => recordMuseSignal("feed_resource_pressure"), 10000);
        timer.unref();
        try {
          do {
            const batch = await this.readInTransaction(tx, q, group, asOf, after, {
              after: deliveryAfter,
            });
            more = batch.more;
            for (const item of batch.items) {
              const target = summaries.get(item.id) ?? {
                id: item.id,
                summary: projectFeedMetrics([]),
                dimensions: new Map(),
              };
              target.summary = mergeFeedMetrics(target.summary, projectFeedMetrics(item.rows));
              for (const r of item.rows) {
                const metadata = {
                  surface: r.surface,
                  community: r.community_slug,
                  theme: null,
                  position: r.position,
                  fold: r.fold,
                  reason: r.reason,
                  algorithm_version: r.algorithm_version,
                  policy_version: r.policy_version,
                };
                const key = JSON.stringify(metadata),
                  previous = target.dimensions.get(key);
                target.dimensions.set(key, {
                  metadata,
                  deliveries: (previous?.deliveries ?? 0) + 1,
                });
              }
              summaries.set(item.id, target);
            }
            deliveryAfter = batch.deliveryAfter ?? null;
          } while (deliveryAfter);
        } finally {
          clearTimeout(timer);
        }
        return {
          more,
          items: [...summaries.values()].map((item) => ({
            id: item.id,
            ...item.summary,
            dimensions: [...item.dimensions.values()],
            dimension_unavailability: {
              theme: "not_recorded_authoritatively",
              position_fold: "null_where_surface_does_not_record",
            },
          })),
        };
      },
      { isolationLevel: "RepeatableRead", timeout: 60000 },
    );
  }
  async readInTransaction(
    tx: Prisma.TransactionClient,
    q: FeedQuery,
    group: FeedGroup,
    asOf: string,
    after: string | null,
    batch?: { after: string | null },
  ) {
    const key =
      group === "video"
        ? Prisma.sql`coalesce(d.video_asset_id, 'legacy:' || encode(sha256(convert_to(d.video_key, 'UTF8')), 'hex'))`
        : Prisma.sql`d.professional_id`;
    const predicate = Prisma.sql`d.delivered_at >= (${q.from}::date::timestamp AT TIME ZONE 'America/Sao_Paulo')
        AND d.delivered_at < least((${q.to}::date::timestamp AT TIME ZONE 'America/Sao_Paulo'), ${new Date(asOf)})
        AND d.expires_at > now()
        AND EXISTS (SELECT 1 FROM users u WHERE u.id=d.professional_id AND u.role='psicologo' AND u.deleted=false)
        ${q.surface ? Prisma.sql`AND d.surface=${q.surface}` : Prisma.empty}
        ${q.community ? Prisma.sql`AND d.community_slug=${q.community}` : Prisma.empty}`;
    const groups = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT ${key} AS id FROM muse_video_deliveries d WHERE ${predicate}
        ${after ? Prisma.sql`AND ${key} > ${after}` : Prisma.empty}
        GROUP BY 1 ORDER BY 1 LIMIT ${q.limit + 1}`);
    const ids = groups.slice(0, q.limit).map((g) => g.id);
    if (!ids.length) return { items: [], more: false, deliveryAfter: null };
    const deliveries = await tx.$queryRaw<
      Array<{
        exposure_id: string;
        video_asset_id: string | null;
        video_code: string;
        professional_id: string;
        surface: string;
        community_slug: string | null;
        position: number | null;
        fold: number | null;
        reason: string | null;
        algorithm_version: string;
        policy_version: string;
      }>
    >(Prisma.sql`SELECT d.exposure_id,d.video_asset_id,
        coalesce(d.video_asset_id, 'legacy:' || encode(sha256(convert_to(d.video_key, 'UTF8')), 'hex')) AS video_code,
        d.professional_id,d.surface,d.community_slug,d.position,d.fold,d.reason,d.algorithm_version,d.policy_version
        FROM muse_video_deliveries d WHERE ${predicate} AND ${key} IN (${Prisma.join(ids)})
        ${batch?.after ? Prisma.sql`AND d.exposure_id > ${batch.after}` : Prisma.empty}
        ORDER BY d.exposure_id LIMIT ${batch ? 251 : 5001}`);
    if (!batch && deliveries.length > 5000) throw new MuseError(422, "muse_reduce_period_or_page");
    const evidence = await this.hydrate(
      tx,
      batch ? deliveries.slice(0, 250) : deliveries,
      Boolean(batch),
    );
    return {
      items: ids.map((id) => ({
        id,
        rows: evidence.filter((d) => (group === "video" ? d.video : d.professional) === id),
      })),
      more: groups.length > q.limit,
      deliveryAfter: batch && deliveries.length > 250 ? evidence.at(-1)!.exposure_id : null,
    };
  }
  // Internal keyset scan: independent of API group/page ceilings.
  async dailyBatch(
    tx: Prisma.TransactionClient,
    start: Date,
    end: Date,
    now: Date,
    after: string | null,
  ) {
    const deliveries = await tx.$queryRaw<DailyDelivery[]>(Prisma.sql`
      SELECT d.exposure_id,d.video_asset_id,
      coalesce(d.video_asset_id, 'legacy:' || encode(sha256(convert_to(d.video_key,'UTF8')),'hex')) AS video_code,
      d.professional_id,d.surface,d.community_slug,d.position,d.fold,d.reason,d.algorithm_version,d.policy_version
      FROM muse_video_deliveries d
      WHERE d.delivered_at >= ${start} AND d.delivered_at < ${end} AND d.expires_at > ${now}
      AND EXISTS(SELECT 1 FROM users u WHERE u.id=d.professional_id AND u.role='psicologo' AND NOT u.deleted)
      ${after ? Prisma.sql`AND d.exposure_id > ${after}` : Prisma.empty}
      ORDER BY d.exposure_id LIMIT 250`);
    return deliveries.length ? this.hydrate(tx, deliveries, true) : [];
  }
  private async hydrate(
    tx: Prisma.TransactionClient,
    deliveries: DailyDelivery[],
    internal = false,
  ) {
    if (!deliveries.length) return [];
    const deliveryIds = deliveries.map((d) => d.exposure_id);
    const observations: Array<{ exposure_id: string; metrics: Prisma.JsonValue }> = [];
    let cursor: string | null = null;
    do {
      const page: Array<{ id: string; exposure_id: string; metrics: Prisma.JsonValue }> =
        await tx.muse_video_measurement.findMany({
          where: { exposure_id: { in: deliveryIds }, ...(cursor ? { id: { gt: cursor } } : {}) },
          take: internal ? 1000 : 10001,
          orderBy: { id: "asc" },
          select: { id: true, exposure_id: true, metrics: true },
        });
      observations.push(...page);
      if (!internal && observations.length > 10000)
        throw new MuseError(422, "muse_reduce_period_or_page");
      if (!internal || page.length < 1000) break;
      cursor = page.at(-1)!.id;
    } while (cursor !== null);
    const results = await tx.$queryRaw<
      Array<{ id: string; profile: bigint; useful: bigint; save: bigint; whatsapp: bigint }>
    >(Prisma.sql`
        SELECT e.id,
          (SELECT count(*) FROM distribution_profile_entries p WHERE p.exposure_id=e.id) AS profile,
          (SELECT count(*) FROM distribution_video_actions a WHERE a.exposure_id=e.id AND a.action='useful') AS useful,
          (SELECT count(*) FROM distribution_video_actions a WHERE a.exposure_id=e.id AND a.action='save') AS save,
          (SELECT count(*) FROM contact_requests c WHERE c.distribution_exposure_id=e.id AND c.deleted=false AND c.channel='whatsapp') AS whatsapp
        FROM distribution_video_exposures e WHERE e.id IN (${Prisma.join(deliveryIds)})`);
    const byDelivery = new Map<string, DeliveryEvidence["observations"]>();
    for (const o of observations) {
      const rows = byDelivery.get(o.exposure_id) ?? [];
      rows.push({ metrics: o.metrics as ReturnType<typeof deriveMeasurement> });
      byDelivery.set(o.exposure_id, rows);
    }
    const resultMap = new Map(results.map((r) => [r.id, r]));
    return deliveries.map((d) => {
      const r = resultMap.get(d.exposure_id);
      return {
        ...d,
        delivery: d.exposure_id,
        video: d.video_code,
        professional: d.professional_id,
        observations: byDelivery.get(d.exposure_id) ?? [],
        results: {
          profile: Number(r?.profile ?? 0),
          useful: Number(r?.useful ?? 0),
          save: Number(r?.save ?? 0),
          whatsapp: Number(r?.whatsapp ?? 0),
        },
      };
    });
  }
}

type DailyDelivery = {
  exposure_id: string;
  video_asset_id: string | null;
  video_code: string;
  professional_id: string;
  surface: string;
  community_slug: string | null;
  position: number | null;
  fold: number | null;
  reason: string | null;
  algorithm_version: string;
  policy_version: string;
};
