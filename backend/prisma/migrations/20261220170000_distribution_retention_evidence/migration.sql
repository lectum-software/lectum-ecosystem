ALTER TABLE "distribution_video_exposures"
ADD COLUMN "duration_ms" INTEGER,
ADD COLUMN "unique_watched_ms" INTEGER,
ADD COLUMN "retention_effective_ms" INTEGER,
ADD COLUMN "retention_tier" INTEGER;

ALTER TABLE "distribution_video_exposures" ADD CONSTRAINT "distribution_retention_bounds"
CHECK (
  ("duration_ms" IS NULL OR "duration_ms" > 0) AND
  ("unique_watched_ms" IS NULL OR ("duration_ms" IS NOT NULL AND "unique_watched_ms" BETWEEN 0 AND "duration_ms")) AND
  ("retention_effective_ms" IS NULL OR "retention_effective_ms" >= 0) AND
  ("retention_tier" IS NULL OR "retention_tier" IN (0, 25, 50, 75, 100))
);
