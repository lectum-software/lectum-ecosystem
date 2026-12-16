-- CreateTable
CREATE TABLE "professional_referral_codes" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "professional_referral_codes_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "professional_referral_codes" ADD CONSTRAINT "referral_code_format"
CHECK (code ~ '^[A-Z0-9]{6,16}$');

-- CreateTable
CREATE TABLE "professional_referral_registrations" (
    "id" TEXT NOT NULL,
    "code_id" TEXT NOT NULL,
    "referrer_id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "recipient_cpf_hash" TEXT NOT NULL,
    "recipient_crp_hash" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "gateway" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "terms_version" TEXT NOT NULL,
    "accepted_at" TIMESTAMP(3) NOT NULL,
    "registered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "state" TEXT NOT NULL DEFAULT 'pending_validation',
    "trial_started_at" TIMESTAMP(3),
    "trial_ends_at" TIMESTAMP(3),
    "qualification_ends_at" TIMESTAMP(3),
    "validation_source" TEXT,
    "validation_reference" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "professional_referral_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "professional_referral_credits" (
    "id" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "receipt_id" TEXT NOT NULL,
    "granted_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "professional_referral_credits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "professional_referral_applications" (
    "id" TEXT NOT NULL,
    "credit_id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "gateway" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "invoice_id" TEXT,
    "state" TEXT NOT NULL DEFAULT 'reserved',
    "charged_cents" INTEGER NOT NULL DEFAULT 0,
    "reserved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "professional_referral_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_codes_owner_id_key" ON "professional_referral_codes"("owner_id");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_codes_code_key" ON "professional_referral_codes"("code");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_registrations_recipient_id_key" ON "professional_referral_registrations"("recipient_id");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_registrations_recipient_cpf_hash_key" ON "professional_referral_registrations"("recipient_cpf_hash");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_registrations_recipient_crp_hash_key" ON "professional_referral_registrations"("recipient_crp_hash");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_registrations_subscription_id_key" ON "professional_referral_registrations"("subscription_id");

-- CreateIndex
CREATE INDEX "professional_referral_registrations_referrer_id_registered__idx" ON "professional_referral_registrations"("referrer_id", "registered_at");

-- CreateIndex
CREATE INDEX "professional_referral_registrations_state_qualification_end_idx" ON "professional_referral_registrations"("state", "qualification_ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_credits_registration_id_key" ON "professional_referral_credits"("registration_id");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_credits_receipt_id_key" ON "professional_referral_credits"("receipt_id");

-- CreateIndex
CREATE INDEX "professional_referral_credits_owner_id_granted_at_idx" ON "professional_referral_credits"("owner_id", "granted_at");

-- CreateIndex
CREATE UNIQUE INDEX "professional_referral_applications_credit_id_key" ON "professional_referral_applications"("credit_id");

-- CreateIndex
CREATE INDEX "professional_referral_applications_owner_id_period_start_idx" ON "professional_referral_applications"("owner_id", "period_start");

-- CreateIndex
CREATE INDEX "professional_referral_applications_state_reserved_at_idx" ON "professional_referral_applications"("state", "reserved_at");

-- CreateIndex
CREATE UNIQUE INDEX "referral_application_period_key" ON "professional_referral_applications"("subscription_id", "period_start");

-- CreateIndex
CREATE UNIQUE INDEX "referral_application_invoice_key" ON "professional_referral_applications"("gateway", "mode", "account_id", "invoice_id");

-- AddForeignKey
ALTER TABLE "professional_referral_registrations" ADD CONSTRAINT "professional_referral_registrations_code_id_fkey" FOREIGN KEY ("code_id") REFERENCES "professional_referral_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_referral_credits" ADD CONSTRAINT "professional_referral_credits_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "professional_referral_registrations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_referral_applications" ADD CONSTRAINT "professional_referral_applications_credit_id_fkey" FOREIGN KEY ("credit_id") REFERENCES "professional_referral_credits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enforce basic financial invariants even if a caller bypasses domain policy.
ALTER TABLE "professional_referral_registrations"
  ADD CONSTRAINT "referral_distinct_people" CHECK (referrer_id <> recipient_id),
  ADD CONSTRAINT "referral_identity_hashes" CHECK (
    recipient_cpf_hash ~ '^[a-f0-9]{64}$' AND recipient_crp_hash ~ '^[a-f0-9]{64}$'
  ),
  ADD CONSTRAINT "referral_registration_state" CHECK (
    state IN ('pending_validation', 'trial', 'qualified', 'expired', 'rejected', 'cancelled')
  ),
  ADD CONSTRAINT "referral_trial_window" CHECK (
    (trial_started_at IS NULL AND trial_ends_at IS NULL AND qualification_ends_at IS NULL
      AND validation_source IS NULL AND validation_reference IS NULL)
    OR
    (trial_started_at IS NOT NULL AND trial_ends_at IS NOT NULL AND qualification_ends_at IS NOT NULL
      AND trial_ends_at = trial_started_at + INTERVAL '30 days'
      AND qualification_ends_at = trial_started_at + INTERVAL '90 days'
      AND validation_source IS NOT NULL AND validation_source IN ('api_approved', 'admin_approved')
      AND validation_reference IS NOT NULL)
  );

ALTER TABLE "professional_referral_applications"
  ADD CONSTRAINT "referral_application_zero_charge" CHECK (charged_cents = 0),
  ADD CONSTRAINT "referral_application_period" CHECK (period_end > period_start),
  ADD CONSTRAINT "referral_application_state" CHECK (state IN ('reserved', 'applied', 'review_required')),
  ADD CONSTRAINT "referral_application_confirmed" CHECK (
    (state = 'applied' AND applied_at IS NOT NULL) OR
    (state <> 'applied' AND applied_at IS NULL)
  );
