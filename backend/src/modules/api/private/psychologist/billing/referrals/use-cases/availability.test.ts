import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";
import { referralCodePattern } from "@/modules/billing/referrals/code-format";

// Execute the actual service with isolated read dependencies: no database or provider requests.
function fixture() {
  const source = readFileSync(`${__dirname}/services.ts`, "utf8");
  const body = source.slice(
    source.indexOf("export async function checkCode"),
    source.indexOf("async function context"),
  );
  const reads: string[] = [];
  const state = {
    enabled: true,
    owner: true,
    self: false,
    contract: true,
    eligible: true,
    fail: false,
  };
  class BillingError extends Error {
    constructor(
      public code: string,
      public status: number,
    ) {
      super(code);
    }
  }
  const repository = {
    codeOwner: async (code: string) => {
      reads.push(code);
      return state.owner ? { id: state.self ? "recipient" : "owner", user_id: "owner-user" } : null;
    },
    contract: async () => (state.contract ? { id: "subscription" } : null),
    coverage: async () => null,
  };
  const check = new Function(
    "context",
    "enabled",
    "repository",
    "referralCodePattern",
    "readStripeReferralMembership",
    "eligibleStripeReferrer",
    "StripeBillingError",
    ts.transpileModule(body.replace("export async", "async"), {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText + ";return checkCode;",
  )(
    async () => ({ profile: { id: "recipient" }, mode: "live", accountId: "account" }),
    () => state.enabled,
    repository,
    referralCodePattern,
    async () => {
      if (state.fail) throw new Error("provider unavailable");
      return { evidence: {} };
    },
    () => state.eligible,
    BillingError,
  );
  return { check: (code = " tulioab23 ") => check({ b: { code } }), state, reads };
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
