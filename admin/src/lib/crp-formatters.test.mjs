import assert from "node:assert/strict";
import test from "node:test";
import {
  formatAdminCrpNumber,
  formatCrpRegistrationNumber,
  formatRankingCrp,
  normalizeCrpRegistrationDisplay,
} from "./crp-formatters.ts";

const crpInput = (crp, registrationNumber = null) => ({
  crp,
  regionalCrp: "21ª Região - PI",
  registrationNumber,
});

test("Admin preserva zeros informados no header e campos CRP", () => {
  assert.equal(formatAdminCrpNumber(crpInput("21ª Região - PI/03324")), "21/03324");
  assert.equal(formatAdminCrpNumber(crpInput("21ª Região - PI/03324", "03324")), "21/03324");
  assert.equal(formatCrpRegistrationNumber("03324"), "03324");
  assert.equal(formatCrpRegistrationNumber("21ª Região - PI/03324"), "03324");
  assert.equal(normalizeCrpRegistrationDisplay("029112"), "029112");
});

test("ranking administrativo nao trunca nem preenche numero CRP", () => {
  assert.equal(formatRankingCrp("21ª Região - PI/03324"), "21/03324");
  assert.equal(formatRankingCrp("7ª Região - RS/029112"), "07/029112");
});

test("campo, header e ranking preservam registros de comprimentos diferentes", () => {
  for (const registration of ["0", "12", "10500", "010500", "00010500", "12345678901234567890"]) {
    assert.equal(normalizeCrpRegistrationDisplay(` ${registration} `), registration);
    assert.equal(formatCrpRegistrationNumber(registration), registration);
    assert.equal(formatAdminCrpNumber({ crp: `9/${registration}` }), `09/${registration}`);
    assert.equal(formatRankingCrp(`9/${registration}`), `09/${registration}`);
  }
  assert.equal(normalizeCrpRegistrationDisplay(null), null);
  assert.equal(formatCrpRegistrationNumber(" "), "Não informado");
});
