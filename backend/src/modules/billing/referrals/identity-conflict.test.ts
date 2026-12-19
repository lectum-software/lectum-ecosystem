import assert from "node:assert/strict";
import test from "node:test";
import { referralCpfConflict } from "./identity-conflict";

test("admin detects equal valid CPFs independent of formatting without returning documents", () => {
  assert.equal(referralCpfConflict("529.982.247-25", "52998224725"), true);
  assert.equal(referralCpfConflict("52998224725", "11144477735"), false);
});

test("missing and invalid identities do not claim self-referral", () => {
  for (const value of [null, "", "11111111111", "123"])
    assert.equal(referralCpfConflict(value, value), false);
  assert.equal(referralCpfConflict("52998224725", null), false);
});
