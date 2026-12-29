CREATE TABLE "muse_daily_runs" (
 "day" TEXT NOT NULL PRIMARY KEY, "revision" TEXT NOT NULL,
 "observed_at" TIMESTAMPTZ NOT NULL, "expires_at" TIMESTAMPTZ NOT NULL,
 "groups" INTEGER NOT NULL, "deliveries" INTEGER NOT NULL,
 "definition" TEXT NOT NULL
);
CREATE INDEX "muse_daily_runs_expiry_idx" ON "muse_daily_runs"("expires_at");
CREATE TABLE "muse_daily_rollups" (
 "id" TEXT NOT NULL PRIMARY KEY, "day" TEXT NOT NULL,
 "video_code" TEXT NOT NULL, "professional_id" TEXT NOT NULL,
 "surface" TEXT NOT NULL, "community" TEXT, "policy_version" TEXT NOT NULL,
 "algorithm_version" TEXT NOT NULL, "summary" JSONB NOT NULL,
 CONSTRAINT "muse_daily_rollups_day_fkey" FOREIGN KEY ("day") REFERENCES "muse_daily_runs"("day") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "muse_daily_rollups_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE INDEX "muse_daily_rollups_day_id_idx" ON "muse_daily_rollups"("day","id");
CREATE INDEX "muse_daily_rollups_professional_day_idx" ON "muse_daily_rollups"("professional_id","day");
CREATE INDEX "muse_daily_rollups_video_day_idx" ON "muse_daily_rollups"("video_code","day");
