import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { referralCodePattern } from "./referral-code.ts";

test("checkout accepts personalized and legacy codes with the same server format", () => {
  for (const value of ["ANA7K2P", "joao2abc", "ABCDEF0123456789"])
    assert.equal(referralCodePattern.test(value), true);
  for (const value of ["ANA", "ANA7K0P", "ANA7K2P\n", "<script>"])
    assert.equal(referralCodePattern.test(value), false);
  const backend = readFileSync(
    new URL("../../../backend/src/modules/billing/referrals/code-format.ts", import.meta.url),
    "utf8",
  );
  assert.ok(backend.includes(referralCodePattern.toString()));
});
