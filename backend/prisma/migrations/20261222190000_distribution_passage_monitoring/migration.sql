-- Optional diagnostic evidence; existing receipts remain unknown, never inferred.
ALTER TABLE "distribution_video_exposures"
  ADD COLUMN "closed_at" TIMESTAMP(3),
  ADD COLUMN "playback_reliable" BOOLEAN;
