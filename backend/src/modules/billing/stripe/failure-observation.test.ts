import assert from "node:assert/strict";
import test from "node:test";
import { StripeGatewayError } from "../payment-gateway/stripe-error";
import { ReferralConflictError } from "../referrals/repository";
import { billingFailureObservation } from "./failure-observation";
import { StripeBillingError } from "./policy";

test("local failures retain closed categories and an enrollment checkpoint", () => {
  const local = billingFailureObservation(
    new StripeBillingError("billing_operation_review_required", 409, "enrollment_contract_missing"),
  );
  assert.equal(local.failure_category, "billing_operation_review_required");
  assert.equal(local.checkpoint, "enrollment_contract_missing");
  assert.equal(
    billingFailureObservation(new ReferralConflictError()).failure_category,
    "referral_conflict",
  );
  assert.equal(
    billingFailureObservation(new StripeGatewayError("configuration_invalid")).failure_category,
    "configuration_invalid",
  );
});
test("diagnostic projection never includes raw errors or arbitrary billing codes", () => {
  const secret = "sensitive-customer-token";
  for (const error of [
    new Error(secret),
    new StripeBillingError(secret),
    { message: secret, stack: secret, customer: secret },
  ]) {
    assert.ok(!JSON.stringify(billingFailureObservation(error)).includes(secret));
  }
});
