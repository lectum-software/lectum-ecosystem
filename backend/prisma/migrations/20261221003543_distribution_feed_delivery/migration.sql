-- CreateTable
CREATE TABLE "distribution_feed_deliveries" (
    "state_id" TEXT NOT NULL,
    "video_id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,

    CONSTRAINT "distribution_feed_deliveries_pkey" PRIMARY KEY ("state_id","video_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "distribution_feed_deliveries_state_id_ordinal_key" ON "distribution_feed_deliveries"("state_id", "ordinal");

-- AddForeignKey
ALTER TABLE "distribution_feed_deliveries" ADD CONSTRAINT "distribution_feed_deliveries_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "distribution_feed_states"("id") ON DELETE CASCADE ON UPDATE CASCADE;
