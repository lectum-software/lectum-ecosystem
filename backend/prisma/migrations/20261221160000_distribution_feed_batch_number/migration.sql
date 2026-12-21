-- Legacy flows start conservatively at one; revisions also count observation closures.
ALTER TABLE "distribution_feed_states"
ADD COLUMN "batch_number" INTEGER NOT NULL DEFAULT 1;
