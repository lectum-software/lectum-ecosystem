-- Reserved separately with lectum-release. Preserve applied migration.
CREATE OR REPLACE FUNCTION muse_history_source() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE pro text; previous jsonb; current_row jsonb; since_at timestamptz; k text;
BEGIN
 IF NOT muse_history_active() THEN RETURN NULL; END IF;
 current_row=to_jsonb(NEW); previous=CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
 SELECT enabled_since INTO since_at FROM muse_history_coverage WHERE id=1;
 IF TG_TABLE_NAME='users' AND TG_OP='INSERT' AND current_row->>'role'='psicologo' THEN
  PERFORM muse_history_append(NEW.id,'account_created',NEW.id,'account:'||NEW.id,NEW.created_at AT TIME ZONE 'UTC','source_timestamp');
 ELSIF TG_TABLE_NAME='psychologist_profiles' THEN
  IF NEW.cfp_verified_at IS NOT NULL AND (previous->>'cfp_verified_at') IS DISTINCT FROM current_row->>'cfp_verified_at' THEN
   PERFORM muse_history_append(NEW.user_id,'registry_verified',NEW.id,'verify:'||NEW.id||NEW.cfp_verified_at::text,
    NEW.cfp_verified_at AT TIME ZONE 'UTC','source_timestamp');
  END IF;
 ELSIF TG_TABLE_NAME='billing_operations' AND TG_OP='INSERT' AND current_row->>'kind'='checkout' THEN
  PERFORM muse_history_append(NEW.user_id,'checkout_started',NEW.id,'checkout:'||NEW.id,
    NEW.created_at AT TIME ZONE 'UTC','operation_reserved',jsonb_build_object('source','billing_operation'));
 ELSIF TG_TABLE_NAME='professional_subscriptions' THEN
  SELECT user_id INTO pro FROM psychologist_profiles WHERE id=NEW.psychologist_id;
  IF TG_OP='INSERT' OR previous->>'status' IS DISTINCT FROM NEW.status THEN
   k=CASE WHEN NEW.status='ativa' THEN 'subscription_activated' ELSE 'subscription_status_changed' END;
   PERFORM muse_history_append(pro,k,NEW.id,'subscription:'||NEW.id||':'||txid_current()||':'||NEW.status,
    clock_timestamp(),'observed_transition',jsonb_build_object('status',NEW.status,'plan_code',NEW.plan_id));
  END IF;
  IF TG_OP='UPDATE' AND OLD.plan_id IS DISTINCT FROM NEW.plan_id THEN
   PERFORM muse_history_append(pro,'plan_changed',NEW.id,'plan:'||NEW.id||':'||txid_current()||':'||NEW.plan_id,
    clock_timestamp(),'observed_transition',jsonb_build_object('plan_code',NEW.plan_id));
  END IF;
 ELSIF TG_TABLE_NAME='ai_content_catalog' AND COALESCE((current_row->>'eligible')::boolean,false) AND
   (TG_OP='INSERT' OR NOT COALESCE((previous->>'eligible')::boolean,false)) THEN
  SELECT owner_id INTO pro FROM video_assets WHERE id=NEW.asset_id;
  -- An insertion for an old asset can be first inventory observation, not publication.
  IF TG_OP='UPDATE' OR EXISTS(SELECT 1 FROM video_assets WHERE id=NEW.asset_id AND created_at AT TIME ZONE 'UTC'>=since_at) THEN
   PERFORM muse_history_append(pro,'video_published',NEW.asset_id,'publication:'||NEW.asset_id||':'||txid_current(),
    clock_timestamp(),'public_eligibility_transition');
   IF EXISTS(SELECT 1 FROM users WHERE id=pro AND created_at AT TIME ZONE 'UTC'>=since_at)
     AND NOT EXISTS(SELECT 1 FROM muse_history_events WHERE professional_id=pro AND kind='first_video_published') THEN
    PERFORM muse_history_append(pro,'first_video_published',NEW.asset_id,'first-video:'||pro,
      clock_timestamp(),'first_observed_for_account_created_in_coverage');
   END IF;
  END IF;
 END IF;
 RETURN NULL;
END $$;
