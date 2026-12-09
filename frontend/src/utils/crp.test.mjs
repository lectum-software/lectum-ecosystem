import assert from "node:assert/strict";
import test from "node:test";
import { formatCrpLabel, formatCrpNumber } from "./crp.ts";

test("preserva zeros informados no numero publico do CRP sem completar digitos", () => {
  assert.equal(formatCrpNumber("7/29112"), "07/29112");
  assert.equal(formatCrpLabel("07/29112"), "CRP 07/29112");
  assert.equal(formatCrpNumber("21ª Região - PI/03324"), "21/03324");
  assert.equal(formatCrpLabel("21/03324"), "CRP 21/03324");
});

test("registros de comprimentos diferentes nao sao truncados nem preenchidos", () => {
  for (const registration of ["0", "12", "10500", "010500", "00010500", "12345678901234567890"]) {
    assert.equal(formatCrpNumber(`9/${registration}`), `09/${registration}`);
    assert.equal(formatCrpLabel(`CRP 09/${registration}`), `CRP 09/${registration}`);
  }
  assert.equal(formatCrpNumber(null), null);
  assert.equal(formatCrpNumber("  "), null);
});

test("mantem a normalizacao do prefixo CRP sem duplicar o rotulo", () => {
  assert.equal(formatCrpLabel("CRP 07/29112"), "CRP 07/29112");
  assert.equal(formatCrpLabel("CRP CRP DEMO/00005"), "CRP DEMO/00005");
});
