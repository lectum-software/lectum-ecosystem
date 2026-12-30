import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  academicFormationSchema,
  normalizeAcademic,
  normalizeWhatsapp,
  updateSchema,
} from "./profile-validation";

it("período acadêmico preserva legado e valida controles novos", () => {
  assert.equal(academicFormationSchema.safeParse({ title: "Legado" }).success, true);
  const base = {
    title: "Psicologia",
    institution: "Universidade",
    graduation_year: "2020",
    start_year: "2015",
    ongoing: false,
  };
  assert.equal(academicFormationSchema.safeParse(base).success, true);
  for (const item of [
    { ...base, start_year: "2021" },
    { ...base, graduation_year: "9999" },
    { ...base, institution: "" },
  ])
    assert.equal(academicFormationSchema.safeParse(item).success, false);
  const ongoing = { ...base, start_year: "2022", ongoing: true, graduation_year: null };
  assert.equal(academicFormationSchema.safeParse(ongoing).success, true);
  assert.equal(normalizeAcademic(ongoing).graduation_year, null);
  assert.equal(academicFormationSchema.safeParse({ ...ongoing, start_year: null }).success, true);
});

describe("contato do perfil sem truncamento", () => {
  it("preserva DDI, DDD e todos os dígitos ao normalizar", () => {
    assert.equal(normalizeWhatsapp("+55 (55) 99999-9999"), "+5555999999999");
    assert.equal(normalizeWhatsapp(null), null);
    assert.equal(normalizeWhatsapp(""), null);
    assert.equal(normalizeWhatsapp(`+${"9".repeat(16)}`), `+${"9".repeat(16)}`);
  });

  it("schema recusa mais de 15 dígitos, sem depender de CPF ou persistência", () => {
    const schema = updateSchema.shape.whatsapp;
    for (const digits of ["9".repeat(15), `55${"9".repeat(11)}`]) {
      assert.equal(schema.safeParse(`+${digits}`).success, true);
    }
    for (const value of [`+${"9".repeat(16)}`, `+55 (55) ${"9".repeat(12)}`]) {
      const parsed = schema.safeParse(value);
      assert.equal(parsed.success, false);
      if (!parsed.success) {
        assert.equal(
          parsed.error.issues[0].message,
          "Informe um WhatsApp com no máximo 15 dígitos",
        );
      }
    }
  });

  it("preserva contrato opcional e aceita formatação sem contar pontuação como dígito", () => {
    const schema = updateSchema.shape.whatsapp;
    for (const value of [undefined, null, "", "+55 (55) 99999-9999"]) {
      assert.equal(schema.safeParse(value).success, true);
    }
  });

  it("mantém o limite existente do nome composto, sem truncar nomes", () => {
    assert.equal(updateSchema.shape.name.safeParse("a".repeat(160)).success, true);
    assert.equal(updateSchema.shape.name.safeParse("a".repeat(161)).success, false);
  });
});
