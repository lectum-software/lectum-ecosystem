CREATE TABLE ai_read_access (
 id text PRIMARY KEY, credential_id text NOT NULL, domain text NOT NULL, route text NOT NULL,
 status integer NOT NULL DEFAULT 0, row_count integer NOT NULL DEFAULT 0, elapsed_ms integer NOT NULL DEFAULT 0,
 reason text, created_at timestamptz NOT NULL DEFAULT now(), lease_until timestamptz NOT NULL
);
CREATE INDEX ai_read_access_budget_idx ON ai_read_access(credential_id, created_at);
CREATE INDEX ai_read_access_retention_idx ON ai_read_access(created_at);
CREATE TABLE ai_read_cursors (
 id text PRIMARY KEY, credential_id text NOT NULL, state jsonb NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX ai_read_cursor_expiry_idx ON ai_read_cursors(expires_at);
CREATE TABLE ai_read_state (id integer PRIMARY KEY, revision bigint NOT NULL DEFAULT 0);
INSERT INTO ai_read_state VALUES (1, 0);
CREATE TABLE ai_content_catalog (
 asset_id text PRIMARY KEY, eligible boolean NOT NULL, changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_content_catalog_changes_idx ON ai_content_catalog(changed_at, asset_id);
CREATE TABLE ai_content_downloads (
 asset_id text PRIMARY KEY, provider_uid text NOT NULL, state text NOT NULL DEFAULT 'unavailable',
 observed_at timestamptz, lease_until timestamptz, attempts integer NOT NULL DEFAULT 0,
 reason text
);

-- Eligibility mirrors public Stream associations; never include question authors.
CREATE FUNCTION muse_video_public(asset_key text) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS (
 SELECT 1 FROM video_assets a JOIN users u ON u.id=a.owner_id
 JOIN psychologist_profiles p ON p.user_id=u.id
 WHERE a.id=asset_key AND NOT a.deleted AND a.status='ready'
 AND u.role='psicologo' AND u.active AND NOT u.deleted AND p.published AND NOT p.deleted
 AND (
 (a.purpose='profile_presentation' AND p.id=a.context_id AND p.video_url='/api/private/video-assets/'||a.id||'/playback')
 OR (a.purpose='community_post' AND EXISTS (
 SELECT 1 FROM community_posts cp JOIN communities c ON c.id=cp.community_id
 WHERE cp.author_id=a.owner_id AND NOT cp.deleted AND cp.status='publicado'
 AND c.active AND NOT c.deleted AND c.slug=a.context_id AND
 ((cp.media_type='video' AND cp.media_url='/api/private/video-assets/'||a.id||'/playback')
 OR EXISTS (SELECT 1 FROM community_post_media m WHERE m.post_id=cp.id AND NOT m.deleted
 AND m.media_type='video' AND m.media_url='/api/private/video-assets/'||a.id||'/playback'))))
 OR (a.purpose='community_reply' AND EXISTS (
 SELECT 1 FROM post_replies r JOIN community_posts cp ON cp.id=r.post_id JOIN communities c ON c.id=cp.community_id
 WHERE r.author_id=a.owner_id AND NOT r.deleted AND r.media_type='video'
 AND r.media_url='/api/private/video-assets/'||a.id||'/playback'
 AND cp.id=a.context_id AND NOT cp.deleted AND cp.status='publicado' AND c.active AND NOT c.deleted))
 ));
$$;

CREATE FUNCTION muse_touch_video(asset_key text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE allowed boolean;
BEGIN
 allowed := muse_video_public(asset_key);
 IF allowed OR EXISTS(SELECT 1 FROM ai_content_catalog WHERE asset_id=asset_key) THEN
 INSERT INTO ai_content_catalog(asset_id,eligible) VALUES(asset_key,allowed)
 ON CONFLICT(asset_id) DO UPDATE SET eligible=EXCLUDED.eligible, changed_at=clock_timestamp();
 END IF;
END;
$$;

-- Inventory is a minimal invalidation index, not a materialized export/result set.
CREATE FUNCTION muse_content_changed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r jsonb; a record; owner_key text; asset_key text;
BEGIN
 UPDATE ai_read_state SET revision=revision+1 WHERE id=1;
 FOR r IN SELECT x FROM (VALUES (to_jsonb(NEW)),(to_jsonb(OLD))) v(x) WHERE x IS NOT NULL LOOP
 IF TG_TABLE_NAME='video_assets' THEN PERFORM muse_touch_video(r->>'id');
 ELSIF TG_TABLE_NAME IN ('video_captions','ai_content_downloads') THEN PERFORM muse_touch_video(r->>'asset_id');
 ELSE
 owner_key := CASE WHEN TG_TABLE_NAME='users' THEN r->>'id'
 WHEN TG_TABLE_NAME='psychologist_profiles' THEN r->>'user_id'
 ELSE r->>'author_id' END;
 FOR a IN SELECT id FROM video_assets WHERE owner_id=owner_key
 OR (TG_TABLE_NAME='communities' AND (context_id=r->>'slug' OR context_id IN
 (SELECT id FROM community_posts WHERE community_id=r->>'id')))
 OR (TG_TABLE_NAME='community_post_media' AND owner_id IN
 (SELECT author_id FROM community_posts WHERE id=r->>'post_id'))
 LOOP PERFORM muse_touch_video(a.id); END LOOP;
 -- Deleting a question also invalidates videos of other professionals replying to it.
 IF TG_TABLE_NAME='community_posts' THEN
 FOR a IN SELECT id FROM video_assets WHERE purpose='community_reply' AND context_id=r->>'id'
 LOOP PERFORM muse_touch_video(a.id); END LOOP;
 END IF;
 END IF;
 END LOOP;
 RETURN NULL;
END;
$$;
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON video_assets FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON users FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON psychologist_profiles FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON community_posts FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON post_replies FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON communities FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON community_post_media FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON video_captions FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
CREATE TRIGGER muse_content_changed AFTER INSERT OR UPDATE OR DELETE ON ai_content_downloads FOR EACH ROW EXECUTE FUNCTION muse_content_changed();
INSERT INTO ai_content_catalog(asset_id,eligible) SELECT id,true FROM video_assets WHERE muse_video_public(id);

