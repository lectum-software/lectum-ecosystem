CREATE TABLE "distribution_video_exposures" (
    "id" TEXT NOT NULL,
    "activation_id" TEXT NOT NULL,
    "professional_id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "visitor_key" TEXT NOT NULL,
    "video_key" TEXT NOT NULL,
    "context_key" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL,
    "effective_ms" INTEGER NOT NULL DEFAULT 0,
    "qualified" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "distribution_video_exposures_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "distribution_exposure_time_check" CHECK ("effective_ms" >= 0),
    CONSTRAINT "distribution_exposure_qualified_check" CHECK ("qualified" = ("effective_ms" >= 5000))
);

CREATE INDEX "distribution_exposure_context_idx" ON "distribution_video_exposures"("activation_id", "professional_id", "context_key", "qualified");
CREATE INDEX "distribution_video_exposures_actor_user_id_idx" ON "distribution_video_exposures"("actor_user_id");
CREATE INDEX "distribution_video_exposures_issued_at_idx" ON "distribution_video_exposures"("issued_at");
ALTER TABLE "distribution_video_exposures" ADD CONSTRAINT "distribution_video_exposures_activation_id_fkey" FOREIGN KEY ("activation_id") REFERENCES "distribution_activations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "distribution_video_exposures" ADD CONSTRAINT "distribution_video_exposures_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "distribution_video_exposures" ADD CONSTRAINT "distribution_video_exposures_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
