import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeReferralSelection } from "./checkout-selection";
import { REFERRAL_TERMS_VERSION } from "./trial-policy";

test("referral checkout requires explicit current consent and canonical code", () => {
  const input = {
    code: " abcdef0123456789 ",
    terms_version: REFERRAL_TERMS_VERSION,
    accepted: true as const,
  };
  assert.deepEqual(normalizeReferralSelection(input), {
    code: "ABCDEF0123456789",
    terms_version: REFERRAL_TERMS_VERSION,
  });
  assert.equal(normalizeReferralSelection({ ...input, code: " ana7k2p " }).code, "ANA7K2P");
  for (const invalid of [
    { ...input, code: "" },
    { ...input, code: "ABCDEF01234567890" },
    { ...input, terms_version: "old" },
    { ...input, accepted: false as unknown as true },
  ])
    assert.throws(() => normalizeReferralSelection(invalid));
});
