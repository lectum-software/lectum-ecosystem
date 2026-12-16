import assert from "node:assert/strict";
import { test } from "node:test";
import { generateReferralCode, referralCodePattern, referralCodePrefix } from "./code-format";

test("personal codes use a bounded first name without accents or personal identifiers", () => {
  assert.equal(referralCodePrefix("  Jo\u00e3o Silva "), "JOAO");
  assert.equal(referralCodePrefix("Maria Clara"), "MARIA");
  assert.equal(referralCodePrefix("Alexandra"), "ALEXAN");
  assert.equal(referralCodePrefix(null), "LECTUM");
  assert.equal(referralCodePrefix("123"), "LECTUM");
  for (let i = 0; i < 100; i++) assert.match(generateReferralCode("Ana"), /^ANA[A-HJ-NP-Z2-9]{4}$/);
});

test("both new and permanent legacy formats remain accepted", () => {
  for (const code of ["ANA7K2P", "joao2abc", "4518EE6564A29381", "abcdef0123456789"])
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
