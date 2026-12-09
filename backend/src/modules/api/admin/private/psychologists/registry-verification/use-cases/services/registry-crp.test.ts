import assert from "node:assert/strict";
import test from "node:test";
import { buildCrp, splitCrp } from "./registry-support";

test("gravacao e leitura administrativas conservam zeros e comprimento do registro", () => {
  for (const registration of ["0", "12", "10500", "010500", "00010500", "12345678901234567890"]) {
    const stored = buildCrp(" 9 ", ` ${registration} `);
    assert.equal(stored, `9/${registration}`);
    assert.deepEqual(splitCrp(stored), {
      regional_crp: "9",
      registration_number: registration,
    });
  }
});
