-- AlterTable
ALTER TABLE "contact_requests" ADD COLUMN     "distribution_exposure_id" TEXT,
ADD COLUMN     "distribution_profile_entry_id" TEXT;

-- CreateTable
CREATE TABLE "distribution_profile_entries" (
    "id" TEXT NOT NULL,
    "exposure_id" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "distribution_profile_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "distribution_profile_entry_exposure_idx" ON "distribution_profile_entries"("exposure_id", "occurred_at");

-- CreateIndex
CREATE INDEX "distribution_profile_entries_occurred_at_idx" ON "distribution_profile_entries"("occurred_at");

-- CreateIndex
CREATE INDEX "contact_requests_distribution_exposure_id_idx" ON "contact_requests"("distribution_exposure_id");

-- CreateIndex
CREATE INDEX "contact_requests_distribution_profile_entry_id_idx" ON "contact_requests"("distribution_profile_entry_id");

-- CreateIndex
CREATE INDEX "distribution_exposure_visitor_idx" ON "distribution_video_exposures"("activation_id", "visitor_key", "professional_id");

-- AddForeignKey
ALTER TABLE "distribution_profile_entries" ADD CONSTRAINT "distribution_profile_entries_exposure_id_fkey" FOREIGN KEY ("exposure_id") REFERENCES "distribution_video_exposures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_distribution_exposure_id_fkey" FOREIGN KEY ("distribution_exposure_id") REFERENCES "distribution_video_exposures"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_distribution_profile_entry_id_fkey" FOREIGN KEY ("distribution_profile_entry_id") REFERENCES "distribution_profile_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
