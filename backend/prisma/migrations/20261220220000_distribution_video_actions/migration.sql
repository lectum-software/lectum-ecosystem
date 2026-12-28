CREATE TABLE "distribution_video_actions" (
    "exposure_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "source_key" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "distribution_video_actions_pkey" PRIMARY KEY ("exposure_id", "action"),
    CONSTRAINT "distribution_video_action_kind_check"
      CHECK ("action" IN ('useful', 'save', 'share', 'favoriteProfessional')),
    CONSTRAINT "distribution_video_action_source_check"
      CHECK (length("source_key") BETWEEN 1 AND 1024)
);
CREATE UNIQUE INDEX "distribution_video_action_source_key"
  ON "distribution_video_actions"("action", "source_key");
CREATE INDEX "distribution_video_actions_occurred_at_idx"
  ON "distribution_video_actions"("occurred_at");
ALTER TABLE "distribution_video_actions"
  ADD CONSTRAINT "distribution_video_actions_exposure_id_fkey"
  FOREIGN KEY ("exposure_id") REFERENCES "distribution_video_exposures"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
