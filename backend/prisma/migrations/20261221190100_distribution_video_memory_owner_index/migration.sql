CREATE INDEX "distribution_video_memory_visitor_key_idx" ON "distribution_video_memory"("visitor_key");
ALTER TABLE "distribution_video_memory" DROP CONSTRAINT "distribution_video_memory_activation_id_fkey";
ALTER TABLE "distribution_video_memory" ADD CONSTRAINT "distribution_video_memory_activation_id_fkey"
  FOREIGN KEY ("activation_id") REFERENCES "distribution_activations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
