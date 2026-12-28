-- The previous expansion was already applied locally and remains immutable.
-- Old revisions cannot identify real batches, especially for empty flows.
ALTER TABLE "distribution_feed_states" ALTER COLUMN "batch_number" DROP NOT NULL;
ALTER TABLE "distribution_feed_states" ALTER COLUMN "batch_number" DROP DEFAULT;
UPDATE "distribution_feed_states" SET "batch_number" = NULL;
