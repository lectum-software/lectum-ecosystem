-- CreateTable
CREATE TABLE "distribution_feed_states" (
    "id" TEXT NOT NULL,
    "activation_id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "visitor_key" TEXT NOT NULL,
    "context_key" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "members" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "distribution_feed_states_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "distribution_feed_state_owner_idx" ON "distribution_feed_states"("activation_id", "visitor_key", "context_key");

-- CreateIndex
CREATE INDEX "distribution_feed_states_actor_user_id_idx" ON "distribution_feed_states"("actor_user_id");

-- CreateIndex
CREATE INDEX "distribution_feed_states_expires_at_idx" ON "distribution_feed_states"("expires_at");

-- AddForeignKey
ALTER TABLE "distribution_feed_states" ADD CONSTRAINT "distribution_feed_states_activation_id_fkey" FOREIGN KEY ("activation_id") REFERENCES "distribution_activations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_feed_states" ADD CONSTRAINT "distribution_feed_states_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
