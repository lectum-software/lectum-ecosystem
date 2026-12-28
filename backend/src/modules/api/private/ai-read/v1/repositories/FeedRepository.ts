import { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/modules/muse-capture/database";
import type { deriveMeasurement } from "@/modules/video-measurement/policy";
import type { DeliveryEvidence } from "@/modules/video-measurement/summary";
import { MuseError } from "../DTOs";
import type { FeedQuery } from "../validator/feed";
export type FeedGroup = "video" | "psychologist";
export class FeedRepository {
  async read(q: FeedQuery, group: FeedGroup, asOf: string, after: string | null) {
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
        await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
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
        if (!ids.length) return { items: [], more: false };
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
        ORDER BY d.exposure_id LIMIT 5001`);
        if (deliveries.length > 5000) throw new MuseError(422, "muse_reduce_period_or_page");
        const deliveryIds = deliveries.map((d) => d.exposure_id);
        const observations = await tx.muse_video_measurement.findMany({
          where: { exposure_id: { in: deliveryIds } },
          take: 10001,
          select: { exposure_id: true, metrics: true },
        });
        if (observations.length > 10000) throw new MuseError(422, "muse_reduce_period_or_page");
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
        const evidence = deliveries.map((d) => {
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
        return {
          items: ids.map((id) => ({
            id,
            rows: evidence.filter((d) => (group === "video" ? d.video : d.professional) === id),
          })),
          more: groups.length > q.limit,
        };
      },
      { isolationLevel: "RepeatableRead", timeout: 15000 },
    );
  }
}
