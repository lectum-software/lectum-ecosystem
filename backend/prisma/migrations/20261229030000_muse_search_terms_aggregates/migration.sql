CREATE TABLE "muse_search_terms_periods" (
 "period_start" TEXT PRIMARY KEY,
 "block_start" TEXT NOT NULL,
 "resolution" TEXT NOT NULL CHECK ("resolution" IN ('week','28_days')),
 "expires_at" TIMESTAMPTZ NOT NULL,
 "digest" TEXT,
 "payload" JSONB,
 "imported_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "muse_search_terms_block_idx" ON "muse_search_terms_periods"("block_start");
CREATE INDEX "muse_search_terms_expiry_idx" ON "muse_search_terms_periods"("expires_at");
