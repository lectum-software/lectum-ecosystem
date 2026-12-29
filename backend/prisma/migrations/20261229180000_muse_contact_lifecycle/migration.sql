-- TASK-509 / ADR-0780. Reservation confirmed by the parallel thread on 2026-12-29.
ALTER TABLE contact_requests ADD COLUMN muse_canonical boolean NOT NULL DEFAULT false;
ALTER TABLE ai_contact_snapshot ADD COLUMN permission_key text;
CREATE INDEX ai_contact_permission_idx ON ai_contact_snapshot(permission_key);
-- Source marker only; no attribution, identity or timestamp is invented.
UPDATE contact_requests c SET muse_canonical=true WHERE EXISTS(SELECT 1 FROM ai_contact_snapshot s WHERE s.contact_id=c.id);
CREATE TABLE ai_contact_control(id integer PRIMARY KEY,enabled boolean NOT NULL DEFAULT false,enabled_until timestamptz,changed_at timestamptz NOT NULL DEFAULT now());
INSERT INTO ai_contact_control(id) VALUES(1);
CREATE TABLE ai_contact_lifecycle(id bigserial PRIMARY KEY,kind text NOT NULL,at timestamptz NOT NULL DEFAULT now(),deadline timestamptz,affected integer NOT NULL DEFAULT 0);
CREATE INDEX ai_contact_lifecycle_at_idx ON ai_contact_lifecycle(at);
CREATE TABLE ai_contact_tickets(id text PRIMARY KEY,professional_id text NOT NULL,session_key text NOT NULL,visitor_key text NOT NULL,permission_key text NOT NULL,consent_version text NOT NULL,smoke boolean NOT NULL DEFAULT false,used boolean NOT NULL DEFAULT false,contact_id text,expires_at timestamptz NOT NULL);
CREATE INDEX ai_contact_ticket_expiry_idx ON ai_contact_tickets(expires_at);
CREATE INDEX ai_contact_ticket_permission_idx ON ai_contact_tickets(permission_key);
CREATE TABLE ai_contact_smoke(ticket_id text PRIMARY KEY,permission_key text NOT NULL,payload jsonb NOT NULL,received_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX ai_contact_smoke_expiry_idx ON ai_contact_smoke(received_at);
CREATE INDEX ai_contact_smoke_permission_idx ON ai_contact_smoke(permission_key);
CREATE VIEW ai_contact_active AS SELECT s.* FROM ai_contact_snapshot s
WHERE received_at>statement_timestamp()-interval '30 days';
CREATE FUNCTION muse_contact_revoke() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE pkey text; affected_count integer; should_revoke boolean;
BEGIN
 IF TG_TABLE_NAME='marketing_consents' THEN
  should_revoke=TG_OP='DELETE';
  IF TG_OP='UPDATE' THEN should_revoke=NEW.revoked_at IS NOT NULL OR NEW.document_version IS DISTINCT FROM OLD.document_version OR NEW.expires_at<=clock_timestamp(); END IF;
  pkey=encode(sha256(convert_to('account:'||OLD.user_id,'UTF8')),'hex');
 ELSE
  should_revoke=TG_OP='DELETE';
  IF TG_OP='UPDATE' THEN should_revoke=NEW.revoked OR NEW.claimed OR NEW.document_version IS DISTINCT FROM OLD.document_version OR NEW.expires_at<=clock_timestamp(); END IF;
  pkey=encode(sha256(convert_to('guest:'||OLD.token_hash,'UTF8')),'hex');
 END IF;
 IF NOT should_revoke THEN RETURN NULL; END IF;
 DELETE FROM ai_contact_tickets WHERE permission_key=pkey;
 DELETE FROM ai_contact_smoke WHERE permission_key=pkey;
 DELETE FROM ai_contact_snapshot WHERE permission_key=pkey;
 GET DIAGNOSTICS affected_count=ROW_COUNT;
 IF affected_count>0 THEN INSERT INTO ai_contact_lifecycle(kind,affected) VALUES('revocation',affected_count); END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER muse_contact_revoke AFTER UPDATE OR DELETE ON marketing_consents FOR EACH ROW EXECUTE FUNCTION muse_contact_revoke();
CREATE TRIGGER muse_contact_revoke AFTER UPDATE OR DELETE ON marketing_guest_attributions FOR EACH ROW EXECUTE FUNCTION muse_contact_revoke();
-- Old snapshots cannot be silently relabelled after expiry or revocation; source marker is durable without pseudonyms.
CREATE FUNCTION muse_contact_source_marker() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN UPDATE contact_requests SET muse_canonical=true WHERE id=NEW.contact_id; RETURN NULL; END $$;
CREATE TRIGGER muse_contact_source_marker AFTER INSERT ON ai_contact_snapshot FOR EACH ROW EXECUTE FUNCTION muse_contact_source_marker();
