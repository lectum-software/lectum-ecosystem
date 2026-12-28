-- Additive; reserved with lectum-release HEAD 4a7d938d5. Disabled control row.
CREATE TABLE muse_history_coverage (
 id integer PRIMARY KEY, enabled boolean NOT NULL DEFAULT false,
 enabled_since timestamptz, changed_at timestamptz NOT NULL DEFAULT now(),
 activation_count integer NOT NULL DEFAULT 0
);
INSERT INTO muse_history_coverage(id) VALUES(1);
CREATE TABLE muse_history_events (
 id bigserial PRIMARY KEY, event_key text NOT NULL UNIQUE,
 professional_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 kind text NOT NULL, entity_id text, occurred_at timestamptz,
 observed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 time_basis text NOT NULL, facts jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX muse_history_professional_time_idx ON muse_history_events(professional_id, observed_at, id);
CREATE INDEX muse_history_entity_kind_idx ON muse_history_events(entity_id,kind,observed_at);
CREATE INDEX muse_history_retention_idx ON muse_history_events(observed_at);
CREATE INDEX muse_delivery_video_time_idx ON muse_video_deliveries(video_asset_id,delivered_at);
CREATE INDEX muse_delivery_professional_time_idx ON muse_video_deliveries(professional_id,delivered_at);
CREATE INDEX muse_delivery_surface_community_time_idx ON muse_video_deliveries(surface,community_slug,delivered_at);
CREATE FUNCTION muse_history_active() RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT enabled FROM muse_history_coverage WHERE id=1;
$$;
CREATE FUNCTION muse_history_control() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 NEW.changed_at=clock_timestamp();
 IF NEW.enabled AND NOT OLD.enabled THEN
   NEW.enabled_since=clock_timestamp(); NEW.activation_count=OLD.activation_count+1;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER muse_history_control BEFORE UPDATE ON muse_history_coverage
 FOR EACH ROW EXECUTE FUNCTION muse_history_control();
CREATE FUNCTION muse_history_append(pro text, event_kind text, entity text, dedupe text,
 source_at timestamptz, basis text, details jsonb DEFAULT '{}'::jsonb) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF NOT muse_history_active() OR NOT EXISTS(SELECT 1 FROM users WHERE id=pro AND role='psicologo' AND NOT deleted) THEN RETURN; END IF;
 INSERT INTO muse_history_events(event_key,professional_id,kind,entity_id,occurred_at,time_basis,facts)
 VALUES(encode(sha256(convert_to(dedupe,'UTF8')),'hex'),pro,event_kind,entity,source_at,basis,details)
 ON CONFLICT(event_key) DO NOTHING;
END $$;
CREATE FUNCTION muse_history_source() RETURNS trigger LANGUAGE plpgsql AS $$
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
 ELSIF TG_TABLE_NAME='ai_content_catalog' AND NEW.eligible AND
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
CREATE TRIGGER muse_history_source AFTER INSERT ON users FOR EACH ROW EXECUTE FUNCTION muse_history_source();
CREATE TRIGGER muse_history_source AFTER INSERT OR UPDATE ON psychologist_profiles FOR EACH ROW EXECUTE FUNCTION muse_history_source();
CREATE TRIGGER muse_history_source AFTER INSERT ON billing_operations FOR EACH ROW EXECUTE FUNCTION muse_history_source();
CREATE TRIGGER muse_history_source AFTER INSERT OR UPDATE ON professional_subscriptions FOR EACH ROW EXECUTE FUNCTION muse_history_source();
CREATE TRIGGER muse_history_source AFTER INSERT OR UPDATE ON ai_content_catalog FOR EACH ROW EXECUTE FUNCTION muse_history_source();

-- Deferred evaluation sees the complete profile transaction including relationship changes.
-- Only booleans are stored; selected private fields never enter the history payload.
CREATE FUNCTION muse_history_profile_state() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE pro text; complete_now boolean; complete_before boolean; prior_exists boolean; since_at timestamptz;
BEGIN
 IF NOT muse_history_active() THEN RETURN NULL; END IF;
 pro=CASE WHEN TG_TABLE_NAME='users' THEN to_jsonb(NEW)->>'id'
   WHEN TG_TABLE_NAME='psychologist_profiles' THEN to_jsonb(NEW)->>'user_id'
   ELSE COALESCE(to_jsonb(NEW)->>'psychologist_id',to_jsonb(OLD)->>'psychologist_id') END;
 IF NOT EXISTS(SELECT 1 FROM users WHERE id=pro AND role='psicologo' AND NOT deleted) THEN RETURN NULL; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(pro,9084));
 SELECT enabled_since INTO since_at FROM muse_history_coverage WHERE id=1;
 SELECT COALESCE(bool_and(
  u.name<>'' AND btrim(COALESCE(p.video_url,''))<>'' AND p.modality IN('online','presencial','hibrido')
  AND COALESCE(p.gender,'')<>'' AND COALESCE(p.cpf,'')<>'' AND p.birthdate IS NOT NULL
  AND COALESCE(p.crp,'') ~ '[^[:space:]]/[[:space:]]*[^[:space:]]'
  AND COALESCE(p.professional_address_city,'')<>'' AND COALESCE(p.professional_address_state,'')<>''
  AND EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.target_audience)='array' THEN p.target_audience ELSE '[]'::jsonb END) a WHERE jsonb_typeof(a)='string' AND a<>'""'::jsonb)
  AND EXISTS(SELECT 1 FROM psychologist_specialties r JOIN specialties c ON c.id=r.specialty_id WHERE r.psychologist_id=pro AND NOT r.deleted AND NOT c.deleted AND c.active)
  AND EXISTS(SELECT 1 FROM psychologist_services r JOIN services c ON c.id=r.service_id WHERE r.psychologist_id=pro AND NOT r.deleted AND NOT c.deleted AND c.active)
  AND EXISTS(SELECT 1 FROM psychologist_approaches r JOIN approaches c ON c.id=r.approach_id WHERE r.psychologist_id=pro AND NOT r.deleted AND NOT c.deleted AND c.active)
 ),false) INTO complete_now FROM users u JOIN psychologist_profiles p ON p.user_id=u.id WHERE u.id=pro AND NOT p.deleted;
 SELECT (facts->>'complete')::boolean INTO complete_before FROM muse_history_events
  WHERE professional_id=pro AND kind='profile_state_observed' AND observed_at>=since_at ORDER BY id DESC LIMIT 1;
 prior_exists=FOUND;
 IF NOT prior_exists OR complete_before IS DISTINCT FROM complete_now THEN
  PERFORM muse_history_append(pro,'profile_state_observed',pro,'profile-state:'||pro||':'||txid_current(),
   clock_timestamp(),'observed_state',jsonb_build_object('complete',complete_now,'rule_version','free-profile-publishing-v1'));
  IF complete_now AND ((prior_exists AND NOT complete_before) OR EXISTS(SELECT 1 FROM users WHERE id=pro AND created_at AT TIME ZONE 'UTC'>=since_at)) THEN
   PERFORM muse_history_append(pro,'profile_completed',pro,'profile-completed:'||pro||':'||txid_current(),clock_timestamp(),'observed_transition');
  END IF;
 END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER muse_history_profile_state AFTER INSERT OR UPDATE ON users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION muse_history_profile_state();
CREATE CONSTRAINT TRIGGER muse_history_profile_state AFTER INSERT OR UPDATE ON psychologist_profiles DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION muse_history_profile_state();
CREATE CONSTRAINT TRIGGER muse_history_profile_state AFTER INSERT OR UPDATE OR DELETE ON psychologist_specialties DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION muse_history_profile_state();
CREATE CONSTRAINT TRIGGER muse_history_profile_state AFTER INSERT OR UPDATE OR DELETE ON psychologist_services DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION muse_history_profile_state();
CREATE CONSTRAINT TRIGGER muse_history_profile_state AFTER INSERT OR UPDATE OR DELETE ON psychologist_approaches DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION muse_history_profile_state();
