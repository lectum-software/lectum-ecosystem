import assert from "node:assert/strict";
import { test } from "node:test";
import type { professional_registry_check } from "@/external/generated/prisma/client";
import { referralProfessionalApproval } from "./approval-policy";

test("referral trial requires an identity-matched current professional approval", () => {
  const saved = process.env.BILLING_REFERRAL_IDENTITY_KEY;
  process.env.BILLING_REFERRAL_IDENTITY_KEY = "a1".repeat(32);
  try {
    const now = new Date("2026-12-15T12:00:00Z");
    const profile = {
      id: "recipient",
      cpf: "11144477735",
      crp: "21/03324",
      crp_status: "aprovado",
      cfp_verified_at: now,
    };
    const check = {
      id: "check",
      psychologist_id: profile.id,
      cpf: profile.cpf,
      registro: "03324",
      uf: "21",
      provider: "manual_admin",
      found: true,
      deleted: false,
      checked_at: now,
      raw: null,
    } as professional_registry_check;
    assert.equal(referralProfessionalApproval(profile, [], now), null);
    assert.deepEqual(referralProfessionalApproval(profile, [check], now), {
      source: "admin_approved",
      reference: "check",
    });
    for (const patch of [
      { found: false },
      { deleted: true },
      { cpf: "52998224725" },
      { registro: "3325" },
      { psychologist_id: "other" },
      { checked_at: new Date(now.getTime() + 1) },
      { checked_at: new Date(now.getTime() - 1) },
    ])
      assert.equal(referralProfessionalApproval(profile, [{ ...check, ...patch }], now), null);
    assert.equal(
      referralProfessionalApproval({ ...profile, crp_status: "rejeitado" }, [check], now),
      null,
    );
    const automatic = {
      ...check,
      provider: "infosimples",
      raw: {
        provider: "infosimples",
        confirmed_at: now.toISOString(),
        confirmed_result_key: "result",
        normalized_results: [
          { key: "result", active: true, nome_regional: "21", registro: "03324" },
        ],
      },
    };
    assert.deepEqual(referralProfessionalApproval(profile, [automatic], now), {
      source: "api_approved",
      reference: "check",
    });
    for (const patch of [
      { confirmed_at: null },
      { confirmed_result_key: "other" },
      {
        normalized_results: [
          { key: "result", active: false, nome_regional: "21", registro: "03324" },
        ],
      },
    ])
      assert.equal(
        referralProfessionalApproval(
          profile,
          [{ ...automatic, raw: { ...automatic.raw, ...patch } }],
          now,
        ),
        null,
      );
  } finally {
    if (saved === undefined) delete process.env.BILLING_REFERRAL_IDENTITY_KEY;
    else process.env.BILLING_REFERRAL_IDENTITY_KEY = saved;
  }
});
