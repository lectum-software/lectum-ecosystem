-- Lectum/Muse: execute unchanged on the authorized source. Output is one aggregate JSON object.
-- No writes, DDL, preparation jobs or provider calls. Reference day must not be changed.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '3s';
SET LOCAL idle_in_transaction_session_timeout = '60s';
SET LOCAL TIME ZONE 'UTC';
WITH bounds AS (
 SELECT timestamp '2026-12-18 00:00:00' AT TIME ZONE 'America/Sao_Paulo' AS lo,
 timestamp '2026-12-19 00:00:00' AT TIME ZONE 'America/Sao_Paulo' AS hi
), contacts AS (
 SELECT c.deleted,c.user_id,c.psychologist_id,c.distribution_exposure_id, EXISTS(SELECT 1 FROM users u WHERE u.id=c.psychologist_id AND u.role='psicologo') AS professional_valid FROM contact_requests c,bounds b
 WHERE c.created_at >= b.lo AT TIME ZONE 'UTC' AND c.created_at < b.hi AT TIME ZONE 'UTC' AND c.channel='whatsapp'
), actions AS (
 SELECT a.id,a.deleted,a.user_id,a.visitor_id,a.session_id,a.occurred_at, CASE WHEN a.target_type='psychologist' AND EXISTS(SELECT 1 FROM users u WHERE u.id=a.target_id AND u.role='psicologo') THEN a.target_id
 WHEN a.target_type IN ('post','community_post') AND EXISTS(SELECT 1 FROM users u WHERE u.id=p.author_id AND u.role='psicologo') THEN p.author_id
 WHEN a.target_type IN ('reply','post_reply') AND EXISTS(SELECT 1 FROM users u WHERE u.id=r.author_id AND u.role='psicologo') THEN r.author_id END AS professional
 FROM important_action_events a CROSS JOIN bounds b
 LEFT JOIN community_posts p ON a.target_type IN ('post','community_post') AND a.target_id=p.id
 LEFT JOIN post_replies r ON a.target_type IN ('reply','post_reply') AND a.target_id=r.id
 WHERE a.occurred_at >= b.lo AT TIME ZONE 'UTC' AND a.occurred_at < b.hi AT TIME ZONE 'UTC'
 AND a.action_type IN ('whatsapp_click','psychologist_video_whatsapp_click')
), measured_actions AS (
 SELECT a.* FROM actions a WHERE NOT a.deleted AND a.professional IS NOT NULL
 AND a.user_id IS DISTINCT FROM a.professional
), observed_entry AS (
 SELECT a.id,
 EXISTS (SELECT 1 FROM page_view_events p WHERE NOT p.deleted AND p.visitor_id=a.visitor_id
 AND p.session_id=a.session_id AND p.is_entry AND p.occurred_at <= a.occurred_at) AS has_entry,
 EXISTS (SELECT 1 FROM page_view_events p WHERE NOT p.deleted AND p.visitor_id=a.visitor_id
 AND p.session_id=a.session_id AND p.is_entry AND p.occurred_at <= a.occurred_at
 AND (p.utm_source IS NOT NULL OR p.utm_campaign IS NOT NULL)) AS has_entry_utm
 FROM measured_actions a
)
SELECT jsonb_build_object(
 'schema_version','1.0', 'extracted_at',transaction_timestamp(), 'timezone','America/Sao_Paulo',
 'reference_day','2026-12-18',
 'interval', (SELECT jsonb_build_object('from',lo,'to_exclusive',hi) FROM bounds),
 'scope',jsonb_build_object('individual_rows_exported',false,'provider_called',false,
 'deployment_commit',null,'flags',null,'flags_reason','runtime_configuration_not_observable_from_database'),
 'migrations',COALESCE((SELECT jsonb_agg(jsonb_build_object('name',migration_name,'finished_at',finished_at,
 'rolled_back',rolled_back_at IS NOT NULL) ORDER BY migration_name)
 FROM "_prisma_migrations" WHERE migration_name ~ '(contact|page_view|visitor_session|plan_history|video_asset|video_caption|marketing|muse_)'),'[]'::jsonb),
 'inventory',jsonb_build_object(
 'contacts',(SELECT jsonb_build_object('total',count(*),'first',(min(created_at) AT TIME ZONE 'UTC'),'last',(max(created_at) AT TIME ZONE 'UTC'),
 'without_visitor_key',count(*) FILTER(WHERE visitor_key IS NULL)) FROM contact_requests WHERE channel='whatsapp' AND NOT deleted),
 'whatsapp_actions',(SELECT jsonb_build_object('total',count(*),'first',(min(occurred_at) AT TIME ZONE 'UTC'),'last',(max(occurred_at) AT TIME ZONE 'UTC'),
 'without_session',count(*) FILTER(WHERE session_id IS NULL OR session_id=''),
 'without_target',count(*) FILTER(WHERE target_id IS NULL)) FROM important_action_events WHERE NOT deleted AND action_type IN ('whatsapp_click','psychologist_video_whatsapp_click')),
 'page_views',(SELECT jsonb_build_object('total',count(*),'first',(min(occurred_at) AT TIME ZONE 'UTC'),'last',(max(occurred_at) AT TIME ZONE 'UTC'),
 'without_entry_path',count(*) FILTER(WHERE entry_path IS NULL),
 'without_utms',count(*) FILTER(WHERE utm_source IS NULL AND utm_medium IS NULL AND utm_campaign IS NULL AND utm_content IS NULL AND utm_term IS NULL))
 FROM page_view_events WHERE NOT deleted),
 'sessions',(SELECT jsonb_build_object('total',count(*),'first',(min(first_seen_at) AT TIME ZONE 'UTC'),'last',(max(last_seen_at) AT TIME ZONE 'UTC'),
 'unknown_device',count(*) FILTER(WHERE device_type='unknown')) FROM visitor_sessions WHERE NOT deleted),
 'subscription_history',(SELECT jsonb_build_object('total',count(*),'first',(min(observed_at) AT TIME ZONE 'UTC'),'last',(max(observed_at) AT TIME ZONE 'UTC'),
 'baseline',count(*) FILTER(WHERE observation='baseline_observed'),
 'observed_changes',count(*) FILTER(WHERE observation<>'baseline_observed')) FROM professional_subscription_history)
 ),
 'reference',jsonb_build_object(
 'contact_requests',(SELECT jsonb_build_object('raw',count(*),'non_deleted',count(*) FILTER(WHERE NOT deleted),
 'self_actions',count(*) FILTER(WHERE user_id=psychologist_id),
'invalid_professional',count(*) FILTER(WHERE NOT professional_valid),
 'eligible_non_self',count(*) FILTER(WHERE NOT deleted AND professional_valid AND user_id IS DISTINCT FROM psychologist_id),
 'with_exposure',count(*) FILTER(WHERE NOT deleted AND distribution_exposure_id IS NOT NULL),
 'unique_session_professional_day',null,'unique_reason','legacy_contact_has_no_session',
 'consent_coverage',null,'consent_reason','legacy_contact_has_no_consent_snapshot',
 'insufficient_volume',count(*) FILTER(WHERE NOT deleted AND professional_valid AND user_id IS DISTINCT FROM psychologist_id)<20) FROM contacts),
 'important_action_events',(SELECT jsonb_build_object('raw',count(*),'deleted',count(*) FILTER(WHERE deleted),
 'unresolved_professional',count(*) FILTER(WHERE professional IS NULL),
 'self_actions',count(*) FILTER(WHERE user_id=professional)) FROM actions),
 'analytics_primary_series',(SELECT jsonb_build_object('name','important_action_event_resolved_non_self',
 'total',count(*),'unique_session_professional_day',count(DISTINCT (visitor_id,session_id,professional)) FILTER(WHERE session_id<>'' AND visitor_id<>''),
 'missing_session',count(*) FILTER(WHERE session_id='' OR visitor_id=''),
 'insufficient_volume',count(*)<20) FROM measured_actions),
 'attribution',(SELECT jsonb_build_object('entry_observed',count(*) FILTER(WHERE has_entry),
 'entry_utm_observed',count(*) FILTER(WHERE has_entry_utm),'no_entry',count(*) FILTER(WHERE NOT has_entry),
 'click_id_presence',null,'click_id_reason','not_in_legacy_schema') FROM observed_entry),
 'excluded_internal_bot_test',null,'exclusion_reason','no_unified_durable_classification',
 'low_volume_rule','Diagnostic count below 20; not a statistical adequacy claim; do not substitute another day'
 ),
 'reconciliation',jsonb_build_object('status','unavailable','matched_pairs',null,
 'unmatched_contacts',null,'unmatched_analytics',null,
 'reason','No deterministic cross-source correlation in legacy schema; no time/name matching'),
 'plan_history_coverage',(SELECT jsonb_build_object('started_at',(min(started_at) AT TIME ZONE 'UTC')) FROM professional_plan_history_coverage),
 'content',(
 SELECT jsonb_build_object('eligible_public_stream_videos',count(*),
 'captions_ready',count(*) FILTER(WHERE vc.state='ready'),
 'captions_absent',count(*) FILTER(WHERE vc.asset_id IS NULL),
 'captions_other',count(*) FILTER(WHERE vc.asset_id IS NOT NULL AND vc.state<>'ready'),
 'download_original_ready',null,'download_reason','No persisted provider-readiness evidence in audited production schema')
 FROM video_assets a JOIN users u ON u.id=a.owner_id
 JOIN psychologist_profiles pp ON pp.user_id=u.id LEFT JOIN video_captions vc ON vc.asset_id=a.id
 WHERE NOT a.deleted AND a.status='ready' AND a.provider='cloudflare_stream'
 AND u.role='psicologo' AND u.active AND NOT u.deleted AND pp.published AND NOT pp.deleted
 AND (
 (a.purpose='profile_presentation' AND pp.id=a.context_id AND pp.video_url='/api/private/video-assets/'||a.id||'/playback')
 OR (a.purpose='community_post' AND EXISTS(
 SELECT 1 FROM community_posts cp JOIN communities co ON co.id=cp.community_id
 WHERE cp.author_id=a.owner_id AND NOT cp.deleted AND cp.status='publicado' AND co.active AND NOT co.deleted
 AND co.slug=a.context_id AND ((cp.media_type='video' AND cp.media_url='/api/private/video-assets/'||a.id||'/playback')
 OR EXISTS(SELECT 1 FROM community_post_media m WHERE m.post_id=cp.id AND NOT m.deleted AND m.media_type='video'
 AND m.media_url='/api/private/video-assets/'||a.id||'/playback'))))
 OR (a.purpose='community_reply' AND EXISTS(
 SELECT 1 FROM post_replies r JOIN community_posts cp ON cp.id=r.post_id JOIN communities co ON co.id=cp.community_id
 WHERE r.author_id=a.owner_id AND NOT r.deleted AND r.media_type='video'
 AND r.media_url='/api/private/video-assets/'||a.id||'/playback'
 AND cp.id=a.context_id AND NOT cp.deleted AND cp.status='publicado' AND co.active AND NOT co.deleted))
 ))
) AS muse_aggregate_export;
COMMIT;
