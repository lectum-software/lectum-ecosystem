-- Expand accepted formats without changing any issued code or referral identity.
BEGIN;
ALTER TABLE "professional_referral_codes" DROP CONSTRAINT "referral_code_format";
ALTER TABLE "professional_referral_codes" ADD CONSTRAINT "referral_code_format"
CHECK (code ~ '^[A-Z0-9]{5,16}$');
ALTER TABLE "professional_referral_checkouts" DROP CONSTRAINT "professional_referral_checkouts_code_check";
ALTER TABLE "professional_referral_checkouts" ADD CONSTRAINT "professional_referral_checkouts_code_check"
CHECK (code ~ '^([A-F0-9]{16}|[A-Z]{1,6}[A-HJ-NP-Z2-9]{4})$');
COMMIT;
