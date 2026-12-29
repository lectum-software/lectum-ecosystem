CREATE TABLE ai_contact_snapshot (
 contact_id text PRIMARY KEY REFERENCES contact_requests(id) ON DELETE CASCADE,
 event_key text NOT NULL UNIQUE, professional_id text NOT NULL,
 session_key text NOT NULL, visitor_key text NOT NULL,
 page text, attribution jsonb NOT NULL, click_ids jsonb NOT NULL,
 context text, device_type text NOT NULL DEFAULT 'unknown', traffic text NOT NULL,
 consent_version text, consent_coverage text NOT NULL,
 received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_contact_snapshot_time_idx ON ai_contact_snapshot(received_at,contact_id);
CREATE INDEX ai_contact_snapshot_unique_idx ON ai_contact_snapshot(professional_id,session_key,received_at);
INSERT INTO ai_read_state VALUES(2,0);
CREATE FUNCTION muse_analytics_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN UPDATE ai_read_state SET revision=revision+1 WHERE id=2; RETURN NULL; END;
$$;
CREATE TRIGGER muse_analytics_changed AFTER INSERT OR UPDATE OR DELETE ON ai_contact_snapshot
FOR EACH STATEMENT EXECUTE FUNCTION muse_analytics_changed();
CREATE TRIGGER muse_analytics_changed AFTER INSERT OR UPDATE OR DELETE ON contact_requests
FOR EACH STATEMENT EXECUTE FUNCTION muse_analytics_changed();
CREATE TRIGGER muse_analytics_changed AFTER INSERT OR UPDATE OR DELETE ON important_action_events
FOR EACH STATEMENT EXECUTE FUNCTION muse_analytics_changed();
CREATE TRIGGER muse_analytics_changed AFTER INSERT OR UPDATE OR DELETE ON page_view_events
FOR EACH STATEMENT EXECUTE FUNCTION muse_analytics_changed();
-- Target ownership can change the resolved professional of historical analytics.
CREATE TRIGGER muse_analytics_changed AFTER INSERT OR UPDATE OR DELETE ON community_posts
FOR EACH STATEMENT EXECUTE FUNCTION muse_analytics_changed();
CREATE TRIGGER muse_analytics_changed AFTER INSERT OR UPDATE OR DELETE ON post_replies
FOR EACH STATEMENT EXECUTE FUNCTION muse_analytics_changed();

