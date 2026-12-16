CREATE TABLE "professional_referral_checkouts" (
    "operation_id" TEXT NOT NULL,
    "code" VARCHAR(16) NOT NULL,
    "terms_version" VARCHAR(64) NOT NULL,
    "accepted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "professional_referral_checkouts_pkey" PRIMARY KEY ("operation_id"),
    CONSTRAINT "professional_referral_checkouts_operation_id_fkey"
      FOREIGN KEY ("operation_id") REFERENCES "billing_operations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "professional_referral_checkouts_code_check" CHECK ("code" ~ '^[A-F0-9]{16}$')
);
