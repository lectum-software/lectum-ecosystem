-- Additive, isolated measurement; no updates to distribution decisions or historical rows.
CREATE TABLE "muse_video_deliveries" (
 "exposure_id" TEXT NOT NULL PRIMARY KEY,
 "professional_id" TEXT NOT NULL, "video_key" TEXT NOT NULL,
 "video_asset_id" TEXT, "community_slug" TEXT, "surface" TEXT NOT NULL,
 "flow_ref" TEXT, "position" INTEGER, "fold" INTEGER, "reason" TEXT,
 "algorithm_version" TEXT NOT NULL, "policy_version" TEXT NOT NULL,
 "delivered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "expires_at" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "muse_video_deliveries_exposure_id_fkey" FOREIGN KEY ("exposure_id")
 REFERENCES "distribution_video_exposures"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "muse_video_deliveries_delivered_at_professional_id_idx"
 ON "muse_video_deliveries"("delivered_at","professional_id");
CREATE INDEX "muse_video_deliveries_expires_at_idx" ON "muse_video_deliveries"("expires_at");
CREATE TABLE "muse_video_measurements" (
 "id" TEXT NOT NULL PRIMARY KEY, "exposure_id" TEXT NOT NULL,
 "session_ref" TEXT NOT NULL, "revision" INTEGER NOT NULL,
 "payload_hash" TEXT NOT NULL, "snapshot" JSONB NOT NULL, "metrics" JSONB NOT NULL,
 "first_received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "muse_video_measurements_exposure_id_fkey" FOREIGN KEY ("exposure_id")
 REFERENCES "muse_video_deliveries"("exposure_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "muse_video_measurements_exposure_id_idx" ON "muse_video_measurements"("exposure_id");
CREATE INDEX "muse_video_measurements_session_ref_idx" ON "muse_video_measurements"("session_ref");
