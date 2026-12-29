import type { Prisma } from "@/external/generated/prisma/client";
import { localTimestamp } from "../use-cases/analytics";
import type { monitoringPeriods } from "../validator/monitoring";

export async function monitoringMetrics(
  tx: Prisma.TransactionClient,
  id: string,
  periods: ReturnType<typeof monitoringPeriods>,
) {
  const [result] = await tx.$queryRaw<Array<{ value: Prisma.JsonObject }>>`
  WITH periods(label,lo,hi) AS (
    VALUES ('current',${periods.current.from}::date,${periods.current.to}::date),
           ('previous',${periods.previous.from}::date,${periods.previous.to}::date)
  ), bounds AS (SELECT label, (lo::timestamp AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'UTC' AS lo,
    least(hi::timestamp AT TIME ZONE 'America/Sao_Paulo', ${periods.cutoff}::timestamptz) AT TIME ZONE 'UTC' AS hi FROM periods),
  posts AS (SELECT p.id,p.created_at,p.community_id, (p.media_type IS DISTINCT FROM 'video' AND NOT EXISTS(SELECT 1 FROM community_post_media m WHERE m.post_id=p.id AND NOT m.deleted AND m.media_type='video')) AS text_only FROM community_posts p JOIN communities c ON c.id=p.community_id
    WHERE p.author_id=${id} AND NOT p.deleted AND p.status='publicado' AND c.active AND NOT c.deleted),
  replies AS (SELECT r.id,r.created_at,p.community_id, (r.media_type IS DISTINCT FROM 'video') AS text_only FROM post_replies r JOIN community_posts p ON p.id=r.post_id
    JOIN communities c ON c.id=p.community_id WHERE r.author_id=${id} AND NOT r.deleted AND NOT r.hidden_from_profile
    AND NOT p.deleted AND p.status='publicado' AND c.active AND NOT c.deleted
    AND NOT EXISTS(SELECT 1 FROM post_replies parent WHERE parent.id=r.parent_reply_id AND parent.deleted)),
  videos AS (SELECT a.id,a.created_at,a.ready_at FROM video_assets a
    WHERE a.owner_id=${id} AND muse_video_public(a.id)),
  canonical AS (SELECT s.received_at AT TIME ZONE 'UTC' AS at,s.session_key,s.traffic FROM ai_contact_active s
    JOIN contact_requests c ON c.id=s.contact_id WHERE s.professional_id=${id} AND NOT c.deleted
    AND c.user_id IS DISTINCT FROM ${id}),
  legacy_contacts AS (SELECT c.created_at AS at FROM contact_requests c WHERE c.psychologist_id=${id}
    AND NOT c.deleted AND c.channel='whatsapp' AND c.user_id IS DISTINCT FROM ${id}
    AND NOT c.muse_canonical AND NOT EXISTS(SELECT 1 FROM ai_contact_active s WHERE s.contact_id=c.id)),
  actions AS (SELECT a.occurred_at AS at,a.visitor_id,a.session_id FROM important_action_events a
    LEFT JOIN community_posts p ON a.target_type IN('post','community_post') AND p.id=a.target_id
    LEFT JOIN post_replies r ON a.target_type IN('reply','post_reply') AND r.id=a.target_id
    WHERE NOT a.deleted AND a.action_type IN('whatsapp_click','psychologist_video_whatsapp_click')
    AND a.user_id IS DISTINCT FROM ${id} AND (
      (a.target_type='psychologist' AND a.target_id=${id}) OR p.author_id=${id} OR r.author_id=${id}))
  SELECT jsonb_build_object(
    'publications',jsonb_build_object(
      'currently_public_posts',(SELECT count(*) FROM posts),
      'currently_public_replies',(SELECT count(*) FROM replies),
'currently_public_text_posts',(SELECT count(*) FROM posts WHERE text_only),
'currently_public_text_replies',(SELECT count(*) FROM replies WHERE text_only),
      'currently_public_videos',(SELECT count(*) FROM videos),
      'last_public_post_created_at',(SELECT max(created_at) AT TIME ZONE 'UTC' FROM posts),
      'last_public_reply_created_at',(SELECT max(created_at) AT TIME ZONE 'UTC' FROM replies),
      'last_public_video_ready_at',(SELECT max(ready_at) AT TIME ZONE 'UTC' FROM videos),
      'last_public_text_created_at',(SELECT max(created_at) AT TIME ZONE 'UTC' FROM (SELECT created_at FROM posts WHERE text_only UNION ALL SELECT created_at FROM replies WHERE text_only) t),
'last_video_published_at',NULL,
      'publication_time_reason','publication_transition_not_recorded',
      'coverage','current_public_inventory_by_creation_time_not_historical_publication',
      'communities',COALESCE((SELECT jsonb_agg(jsonb_build_object('code',c.id,'name',c.name,'slug',c.slug) ORDER BY c.id)
        FROM communities c WHERE c.id IN(SELECT community_id FROM posts UNION SELECT community_id FROM replies)),'[]'::jsonb)
    ),
    'periods',(SELECT jsonb_object_agg(b.label,jsonb_build_object(
      'public_posts_created',(SELECT count(*) FROM posts p WHERE p.created_at>=b.lo AND p.created_at<b.hi),
      'public_replies_created',(SELECT count(*) FROM replies r WHERE r.created_at>=b.lo AND r.created_at<b.hi),
      'public_text_posts_created',(SELECT count(*) FROM posts p WHERE p.text_only AND p.created_at>=b.lo AND p.created_at<b.hi),
'public_text_replies_created',(SELECT count(*) FROM replies r WHERE r.text_only AND r.created_at>=b.lo AND r.created_at<b.hi),
'public_video_assets_created',(SELECT count(*) FROM videos v WHERE v.created_at>=b.lo AND v.created_at<b.hi),
      'clicks',jsonb_build_object(
        'canonical',jsonb_build_object(
          'total_clicks',CASE WHEN EXISTS(SELECT 1 FROM ai_contact_active) THEN
            (SELECT count(*) FROM canonical s WHERE s.at>=b.lo AND s.at<b.hi AND s.traffic NOT IN('internal','known_bot','test')) ELSE NULL END,
          'unique_session_professional_day',CASE WHEN EXISTS(SELECT 1 FROM ai_contact_active) THEN
            (SELECT count(DISTINCT(s.session_key,(s.at AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date)) FROM canonical s
             WHERE s.at>=b.lo AND s.at<b.hi AND s.traffic NOT IN('internal','known_bot','test')) ELSE NULL END,
          'excluded',(SELECT count(*) FROM canonical s WHERE s.at>=b.lo AND s.at<b.hi AND s.traffic IN('internal','known_bot','test')),
          'unclassified',(SELECT count(*) FROM canonical s WHERE s.at>=b.lo AND s.at<b.hi AND s.traffic='unclassified')
        ),
        'legacy_contacts',jsonb_build_object('total_clicks',(SELECT count(*) FROM legacy_contacts c WHERE c.at>=b.lo AND c.at<b.hi),'unique_clicks',NULL),
        'legacy_analytics',jsonb_build_object('total_clicks',(SELECT count(*) FROM actions a WHERE a.at>=b.lo AND a.at<b.hi),
          'unique_session_professional_day',(SELECT count(DISTINCT(a.visitor_id,a.session_id,(a.at AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date))
             FROM actions a WHERE a.at>=b.lo AND a.at<b.hi AND a.visitor_id<>'' AND a.session_id<>''))
      ))) FROM bounds b),
    'coverage',jsonb_build_object('collection_started_at',NULL,
      'first_canonical_observed_at',(SELECT min(received_at) FROM ai_contact_active),
      'canonical','observed_only_collection_continuity_unknown',
      'legacy','stored_records_only_exclusions_and_continuity_unknown',
      'zero','zero_stored_records_does_not_prove_zero_real_activity',
      'reconciliation','sources_not_summed_no_deterministic_pairing',
      'conversion',NULL,'conversion_reason','feed_denominator_not_validated')
  ) AS value`;
  const data = result.value;
  for (const section of [data.publications, data.coverage]) {
    if (section && typeof section === "object" && !Array.isArray(section)) {
      for (const [key, value] of Object.entries(section)) {
        if (key.endsWith("_at") && typeof value === "string")
          section[key] = localTimestamp(new Date(value));
      }
    }
  }
  return data;
}
