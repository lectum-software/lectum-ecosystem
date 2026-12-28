CREATE TABLE "distribution_learning_boundaries" (
  "visitor_key" TEXT NOT NULL PRIMARY KEY,
  "actor_user_id" TEXT,
  "reset_at" TIMESTAMP(3) NOT NULL,
  FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "distribution_learning_boundaries_actor_user_id_idx"
  ON "distribution_learning_boundaries"("actor_user_id");

CREATE TABLE "distribution_video_memory" (
  "activation_id" TEXT NOT NULL,
  "visitor_key" TEXT NOT NULL,
  "video_key" TEXT NOT NULL,
  "professional_id" TEXT NOT NULL,
  "actor_user_id" TEXT,
  "seen" BOOLEAN NOT NULL DEFAULT false,
  "skipped" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("activation_id", "visitor_key", "video_key"),
  CHECK ("seen" OR "skipped"),
  FOREIGN KEY ("activation_id") REFERENCES "distribution_activations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("professional_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "distribution_video_memory_actor_user_id_idx" ON "distribution_video_memory"("actor_user_id");
CREATE INDEX "distribution_video_memory_professional_id_idx" ON "distribution_video_memory"("professional_id");
