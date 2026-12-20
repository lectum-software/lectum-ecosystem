-- Additive ledger after the initial activation migration.
ALTER TABLE "contact_requests"
ADD COLUMN "distribution_confirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "distribution_processed_at" TIMESTAMP(3);
CREATE INDEX "contact_distribution_pending_idx"
ON "contact_requests"("distribution_confirmed", "distribution_processed_at", "created_at");

CREATE TABLE "distribution_visitor_claims" (
  "visitor_key" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "distribution_contact_results" (
  "id" TEXT PRIMARY KEY,
  "activation_id" TEXT NOT NULL REFERENCES "distribution_activations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "professional_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "visitor_key" TEXT NOT NULL,
  "actor_user_id" TEXT REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "first_contact_at" TIMESTAMP(3) NOT NULL,
  "source_contact_id" TEXT NOT NULL
);
CREATE UNIQUE INDEX "distribution_contact_results_source_contact_id_key" ON "distribution_contact_results"("source_contact_id");
CREATE UNIQUE INDEX "distribution_results_visitor_key"
ON "distribution_contact_results"("activation_id", "professional_id", "visitor_key");
CREATE INDEX "distribution_results_time_idx"
ON "distribution_contact_results"("activation_id", "professional_id", "first_contact_at");
CREATE INDEX "distribution_contact_results_actor_user_id_idx" ON "distribution_contact_results"("actor_user_id");
CREATE INDEX "distribution_visitor_claims_user_id_idx" ON "distribution_visitor_claims"("user_id");
