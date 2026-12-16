-- Intermediate durable state never authorizes collection or entitlement.
ALTER TABLE "professional_referral_registrations"
  DROP CONSTRAINT "referral_registration_state",
  ADD CONSTRAINT "referral_registration_state" CHECK (
    state IN ('pending_validation', 'activating', 'trial', 'qualified', 'expired', 'rejected', 'cancelled')
  );
