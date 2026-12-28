CREATE TABLE "distribution_theme_memory" (
  "activation_id" TEXT NOT NULL,
  "visitor_key" TEXT NOT NULL,
  "community_id" TEXT NOT NULL,
  "actor_user_id" TEXT,
  "last_interest_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "distribution_theme_memory_pkey" PRIMARY KEY ("activation_id", "visitor_key", "community_id"),
  CONSTRAINT "distribution_theme_memory_activation_id_fkey" FOREIGN KEY ("activation_id") REFERENCES "distribution_activations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "distribution_theme_memory_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "distribution_theme_memory_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "distribution_theme_memory_actor_user_id_idx" ON "distribution_theme_memory"("actor_user_id");
CREATE INDEX "distribution_theme_memory_community_id_idx" ON "distribution_theme_memory"("community_id");
