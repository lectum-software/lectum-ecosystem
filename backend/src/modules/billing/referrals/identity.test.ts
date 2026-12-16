import assert from "node:assert/strict";
import { test } from "node:test";
import { ReferralIdentityError, referralIdentityHashes } from "./identity";

const secret = "a1".repeat(32);
const profile = { cpf: "52998224725", crp: "07/029112" };

test("referral identity canonicalizes formatting without exposing identifiers", () => {
  const expected = referralIdentityHashes(profile, secret);
  for (const crp of ["7/29112", "CRP-07/029112", "7ª Região - RS/029112"]) {
    assert.deepEqual(referralIdentityHashes({ cpf: "529.982.247-25", crp }, secret), expected);
  }
  assert.match(expected.cpfHash, /^[a-f0-9]{64}$/);
  assert.match(expected.crpHash, /^[a-f0-9]{64}$/);
  assert.notEqual(expected.cpfHash, expected.crpHash);
  assert.notDeepEqual(referralIdentityHashes(profile, "b2".repeat(32)), expected);
  assert.notEqual(
    referralIdentityHashes({ ...profile, crp: "08/029112" }, secret).crpHash,
    expected.crpHash,
  );
  assert.equal(profile.crp, "07/029112");
});

test("referral identity rejects missing or ambiguous identity and malformed keys", () => {
  for (const cpf of [null, "", "11111111111", "52998224724", "abc52998224725"]) {
    assert.throws(() => referralIdentityHashes({ ...profile, cpf }, secret), ReferralIdentityError);
  }
  for (const crp of [null, "", "029112", "RS/029112", "00/29112", "07/29A112", "07/029112/1"]) {
    assert.throws(() => referralIdentityHashes({ ...profile, crp }, secret), ReferralIdentityError);
  }
  for (const key of ["", "short", "z".repeat(64)]) {
    assert.throws(() => referralIdentityHashes(profile, key), ReferralIdentityError);
  }
});
