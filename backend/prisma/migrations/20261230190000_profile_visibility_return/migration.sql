CREATE TABLE "profile_visibility_pause" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "profile_id" TEXT NOT NULL REFERENCES "psychologist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "hidden_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resumed_at" TIMESTAMP(3),
  "reason" TEXT,
  "note" TEXT,
  "return_date" TEXT,
  "return_mode" TEXT,
  "due_at" TIMESTAMP(3),
  "default_delay" BOOLEAN NOT NULL DEFAULT false,
  "state" TEXT NOT NULL DEFAULT 'none',
  "revision" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX "profile_visibility_pause_profile_id_hidden_at_idx" ON "profile_visibility_pause"("profile_id", "hidden_at");
CREATE INDEX "profile_visibility_pause_state_due_at_idx" ON "profile_visibility_pause"("state", "due_at");
CREATE UNIQUE INDEX "profile_visibility_one_open" ON "profile_visibility_pause"("profile_id") WHERE "resumed_at" IS NULL;
CREATE TABLE "profile_visibility_event" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "pause_id" TEXT NOT NULL REFERENCES "profile_visibility_pause"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "kind" TEXT NOT NULL,
  "detail" JSONB
);
CREATE INDEX "profile_visibility_event_pause_id_created_at_idx" ON "profile_visibility_event"("pause_id", "created_at");

-- Covers every existing publication writer, including previous application versions.
-- No historical interval is inferred for profiles hidden before this migration.
CREATE FUNCTION track_profile_visibility() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE pause_row profile_visibility_pause%ROWTYPE;
BEGIN
  IF OLD.published = NEW.published THEN RETURN NEW; END IF;
  IF NOT NEW.published THEN
    INSERT INTO profile_visibility_pause (id, profile_id)
    VALUES (gen_random_uuid()::text, NEW.id)
    RETURNING * INTO pause_row;
    INSERT INTO profile_visibility_event(id, pause_id, kind)
    VALUES(gen_random_uuid()::text, pause_row.id, 'hidden');
  ELSE
    SELECT * INTO pause_row FROM profile_visibility_pause
    WHERE profile_id = NEW.id AND resumed_at IS NULL FOR UPDATE;
    IF FOUND THEN
      UPDATE profile_visibility_pause SET resumed_at = clock_timestamp(),
        state = CASE WHEN state = 'auto_completed' THEN state ELSE 'cancelled' END,
        due_at = NULL, revision = revision + 1 WHERE id = pause_row.id;
      IF pause_row.state = 'pending' THEN
        INSERT INTO profile_visibility_event(id, pause_id, kind)
        VALUES(gen_random_uuid()::text, pause_row.id, 'schedule_cancelled');
      END IF;
      INSERT INTO profile_visibility_event(id, pause_id, kind)
      VALUES(gen_random_uuid()::text, pause_row.id,
        CASE WHEN pause_row.state = 'auto_completed' THEN 'activated_automatically' ELSE 'activated_manually' END);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER profile_visibility_changed AFTER UPDATE OF published ON psychologist_profiles
FOR EACH ROW EXECUTE FUNCTION track_profile_visibility();
