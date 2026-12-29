import { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/modules/muse-capture/database";
import { MuseError } from "../DTOs";

type Series = "canonical" | "legacy_contacts" | "legacy_analytics";
export class AnalyticsRepository {
  async read(
    from: string,
    to: string,
    asOf: string,
    after: string | null,
    limit: number,
    series: Series,
  ) {
    const key = after ? (JSON.parse(after) as { at: string; id: string }) : null;
    const bounds = Prisma.sql`WITH b AS(SELECT (${from}::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AS lo,
  LEAST(${to}::date::timestamp AT TIME ZONE 'America/Sao_Paulo',${asOf}::timestamptz) AS hi),
  legacy_actions AS(SELECT a.id,a.visitor_id,a.session_id,a.user_id,a.path,a.occurred_at,
   CASE WHEN a.target_type='psychologist' AND EXISTS(SELECT 1 FROM users u WHERE u.id=a.target_id AND u.role='psicologo') THEN a.target_id
   WHEN a.target_type IN('post','community_post') AND EXISTS(SELECT 1 FROM users u WHERE u.id=p.author_id AND u.role='psicologo') THEN p.author_id
   WHEN a.target_type IN('reply','post_reply') AND EXISTS(SELECT 1 FROM users u WHERE u.id=r.author_id AND u.role='psicologo') THEN r.author_id END AS professional
   FROM important_action_events a CROSS JOIN b
   LEFT JOIN community_posts p ON a.target_type IN('post','community_post') AND p.id=a.target_id
   LEFT JOIN post_replies r ON a.target_type IN('reply','post_reply') AND r.id=a.target_id
   WHERE NOT a.deleted AND a.action_type IN('whatsapp_click','psychologist_video_whatsapp_click')
   AND a.occurred_at >= b.lo AT TIME ZONE 'UTC' AND a.occurred_at < b.hi AT TIME ZONE 'UTC')
  `;
    const all = Prisma.sql`${bounds}, events AS(
   SELECT c.id AS event_ref,s.professional_id AS psychologist_code,s.received_at AS occurred_at,
    s.page,(s.attribution - 'utm_term') AS attribution,s.click_ids,s.device_type,s.consent_coverage,
    'canonical'::text AS series
   FROM ai_contact_snapshot s JOIN contact_requests c ON c.id=s.contact_id CROSS JOIN b
   WHERE NOT c.deleted AND c.user_id IS DISTINCT FROM s.professional_id AND s.received_at>=b.lo AND s.received_at<b.hi AND s.traffic NOT IN('internal','known_bot','test')
   UNION ALL
   SELECT c.id,c.psychologist_id,c.created_at AT TIME ZONE 'UTC',NULL,NULL,NULL,NULL,NULL,'legacy_contacts'
   FROM contact_requests c CROSS JOIN b WHERE NOT c.deleted AND c.channel='whatsapp'
    AND c.created_at >= b.lo AT TIME ZONE 'UTC' AND c.created_at < b.hi AT TIME ZONE 'UTC'
    AND EXISTS(SELECT 1 FROM users u WHERE u.id=c.psychologist_id AND u.role='psicologo') AND c.user_id IS DISTINCT FROM c.psychologist_id AND NOT EXISTS(SELECT 1 FROM ai_contact_snapshot s WHERE s.contact_id=c.id)
   UNION ALL
   SELECT a.id,a.professional,a.occurred_at AT TIME ZONE 'UTC',a.path,NULL,NULL,NULL,NULL,'legacy_analytics'
   FROM legacy_actions a WHERE a.professional IS NOT NULL AND a.user_id IS DISTINCT FROM a.professional)
   SELECT event_ref,psychologist_code,occurred_at,page,attribution,click_ids,device_type,consent_coverage,series FROM events
   WHERE series=${series} AND (${key?.at ?? null}::timestamptz IS NULL OR (occurred_at,event_ref)>(${key?.at ?? null}::timestamptz,${key?.id ?? null}::text))
   ORDER BY occurred_at,event_ref LIMIT ${limit + 1}`;
    const rows =
      await prisma.$queryRaw<
        Array<{
          event_ref: string;
          psychologist_code: string;
          occurred_at: Date;
          page: string | null;
          attribution: unknown;
          click_ids: unknown;
          device_type: string | null;
          consent_coverage: string | null;
          series: string;
        }>
      >(all);
    const [summary] = await prisma.$queryRaw<Array<{ value: Prisma.JsonValue }>>`${bounds}
   SELECT jsonb_build_object(
   'canonical',(SELECT jsonb_build_object('total_clicks',count(*),
    'unique_session_professional_day',count(DISTINCT (s.session_key,s.professional_id,(s.received_at AT TIME ZONE 'America/Sao_Paulo')::date)),
    'unclassified_traffic',count(*) FILTER(WHERE s.traffic='unclassified'))
    FROM ai_contact_snapshot s JOIN contact_requests c ON c.id=s.contact_id CROSS JOIN b
    WHERE NOT c.deleted AND c.user_id IS DISTINCT FROM s.professional_id AND s.received_at>=b.lo AND s.received_at<b.hi AND s.traffic NOT IN('internal','known_bot','test')),
   'canonical_by_campaign',COALESCE((SELECT jsonb_agg(g) FROM (
      SELECT s.attribution->>'utm_source' AS utm_source,s.attribution->>'utm_medium' AS utm_medium,
        s.attribution->>'utm_campaign' AS utm_campaign,s.attribution->>'campaign_review' AS campaign_review,
        count(*) AS total_clicks,
        count(DISTINCT(s.session_key,s.professional_id,(s.received_at AT TIME ZONE 'America/Sao_Paulo')::date)) AS unique_session_professional_day
      FROM ai_contact_snapshot s JOIN contact_requests c ON c.id=s.contact_id CROSS JOIN b
      WHERE NOT c.deleted AND c.user_id IS DISTINCT FROM s.professional_id AND s.received_at>=b.lo AND s.received_at<b.hi
        AND s.traffic NOT IN('internal','known_bot','test')
      GROUP BY 1,2,3,4 ORDER BY 1,2,3,4 LIMIT 1001
    ) g),'[]'::jsonb),
   'canonical_self_contacts',(SELECT count(*) FROM ai_contact_snapshot s JOIN contact_requests c ON c.id=s.contact_id CROSS JOIN b
     WHERE NOT c.deleted AND c.user_id=s.professional_id AND s.received_at>=b.lo AND s.received_at<b.hi),
   'canonical_excluded',(SELECT count(*) FROM ai_contact_snapshot s CROSS JOIN b WHERE s.received_at>=b.lo AND s.received_at<b.hi AND s.traffic IN('internal','known_bot','test')),
   'contacts_total',(SELECT count(*) FROM contact_requests c CROSS JOIN b WHERE NOT c.deleted AND c.channel='whatsapp'
    AND c.created_at>=b.lo AT TIME ZONE 'UTC' AND c.created_at<b.hi AT TIME ZONE 'UTC'),
   'analytics_total',(SELECT count(*) FROM legacy_actions),
'legacy_analytics_unresolved',(SELECT count(*) FROM legacy_actions WHERE professional IS NULL),
'legacy_analytics_self',(SELECT count(*) FROM legacy_actions WHERE user_id=professional),
   'legacy_analytics_eligible',(SELECT count(*) FROM legacy_actions WHERE professional IS NOT NULL AND user_id IS DISTINCT FROM professional),
   'legacy_analytics_unique_session_professional_day',(SELECT count(DISTINCT(visitor_id,session_id,professional,(occurred_at AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date))
    FROM legacy_actions WHERE professional IS NOT NULL AND user_id IS DISTINCT FROM professional AND visitor_id<>'' AND session_id<>''),
   'matched_pairs',NULL,'unmatched_contacts',NULL,'unmatched_analytics',NULL,
   'reconciliation_status','unavailable_no_deterministic_cross_source_key',
   'unique_visitor_professional_30d',NULL,'visitor_30d_coverage','pending_privacy_retention_decision',
   'first_canonical_observed_at',(SELECT min(received_at) FROM ai_contact_snapshot)
   ) AS value`;
    const value = summary.value as Prisma.JsonObject;
    if (Array.isArray(value.canonical_by_campaign) && value.canonical_by_campaign.length > 1000)
      throw new MuseError(422, "muse_reduce_period_or_page");
    return { rows, summary: summary.value };
  }
}
