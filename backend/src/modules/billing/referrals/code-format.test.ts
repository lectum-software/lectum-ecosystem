import assert from "node:assert/strict";
import { test } from "node:test";
import { generateReferralCode, referralCodePattern, referralCodePrefix } from "./code-format";

test("personal codes use a bounded first name without accents or personal identifiers", () => {
  assert.equal(referralCodePrefix("  Jo\u00e3o Silva "), "JOAO");
  assert.equal(referralCodePrefix("Maria Clara"), "MARIA");
  assert.equal(referralCodePrefix("Alexandra"), "ALEXAN");
  assert.equal(referralCodePrefix(null), "LECTUM");
  assert.equal(referralCodePrefix("123"), "LECTUM");
  for (const name of ["Ana", "Tulio", "João", "Alexandra", null, "123"]) {
    const prefix = referralCodePrefix(name);
    for (let i = 0; i < 100; i++) {
      const code = generateReferralCode(name);
      assert.equal(code.slice(0, prefix.length), prefix);
      assert.match(code.slice(prefix.length), /^[2-9][A-HJ-NP-Z2-9]{3}$/);
      assert.equal(referralCodePattern.test(code), true);
    }
  }
});

test("both new and permanent legacy formats remain accepted", () => {
  for (const code of ["ANA7K2P", "joao2abc", "TULIOPWLK", "4518EE6564A29381", "abcdef0123456789"])
    assert.equal(referralCodePattern.test(code), true);
  for (const code of [
    "",
    "ANA",
    "ANA-7K2P",
    "ANA7K0P",
    "4518EE6564A293811",
    " ANA7K2P",
    "ANA7K2P\n",
  ])
    assert.equal(referralCodePattern.test(code), false);
});
