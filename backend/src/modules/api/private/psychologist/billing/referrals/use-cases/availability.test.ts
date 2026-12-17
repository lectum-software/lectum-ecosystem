import assert from "node:assert/strict";
import { test } from "node:test";
import type { IReferralsDTO } from "../DTOs/IReferralsDTO";
import { checkCode } from "./services";

// Execute the actual service with isolated read dependencies: no database or provider requests.
function fixture() {
  const reads: string[] = [];
  const state = {
    enabled: true,
    owner: true,
    self: false,
    contract: true,
    eligible: true,
    fail: false,
  };
  const repository = {
    codeOwner: async (code: string) => {
      reads.push(code);
      return state.owner ? { id: state.self ? "recipient" : "owner", user_id: "owner-user" } : null;
    },
    contract: async () => (state.contract ? { id: "subscription" } : null),
    coverage: async () => null,
  };
  const dependencies = {
    context: async () => ({ profile: { id: "recipient" }, mode: "live", accountId: "account" }),
    enabled: () => state.enabled,
    repository,
    readStripeReferralMembership: async () => {
      if (state.fail) throw new Error("provider unavailable");
      return { evidence: {} };
    },
    eligibleStripeReferrer: () => state.eligible,
  } as unknown as NonNullable<Parameters<typeof checkCode>[1]>;
  return {
    check: (code = " tulioab23 ") => checkCode({ b: { code } } as IReferralsDTO, dependencies),
    state,
    reads,
  };
}

test("availability normalizes validated body, reads eligibility and returns no owner details", async () => {
  const f = fixture();
  assert.deepEqual(await f.check(), { available: true });
  assert.deepEqual(f.reads, ["TULIOAB23"]);
});

test("disabled, malformed, missing, self and ineligible codes never turn green", async () => {
  for (const key of ["enabled", "owner", "contract", "eligible"] as const) {
    const f = fixture();
    f.state[key] = false;
    assert.deepEqual(await f.check(), { available: false });
  }
  const f = fixture();
  f.state.self = true;
  assert.deepEqual(await f.check(), { available: false });
  const invalid = fixture();
  assert.deepEqual(await invalid.check("invalid"), { available: false });
  assert.equal(invalid.reads.length, 0);
});

test("provider failure is unknown, not an unavailable code", async () => {
  const f = fixture();
  f.state.fail = true;
  await assert.rejects(f.check(), { status: 503, code: "billing_referral_unavailable" });
});
