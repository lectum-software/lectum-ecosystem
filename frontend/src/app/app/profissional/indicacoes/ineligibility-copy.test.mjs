import "../../../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const { referralIneligibilityCopy } = await import("./ineligibility-copy.ts");
const courtesy = {
  status: "ativa",
  source: "admin_grant",
  plan: { slug: "profissional", active: true },
};
const free = { status: "ativa", source: "free_signup", plan: { slug: "gratuito", active: true } };
const paid = { ...courtesy, source: "stripe" };

test("referral ineligibility notice uses the Lectum danger color", () => {
  const source = readFileSync(new URL("./logic.tsx", import.meta.url), "utf8");
  assert.match(source, /!data\.eligible\s*\?\s*\(\s*<p className="text-sm leading-6 text-danger">/);
});

test("same CPF is an explicit rule conflict, not an activation wait", () => {
  const text = referralIneligibilityCopy([free], {
    state: "review",
    block_reason: "same_cpf",
    blocks_upgrade: true,
  });
  assert.match(text, /mesmo CPF/);
  assert.match(text, /cancelar a solicitação ou falar com o suporte/);
  assert.doesNotMatch(text, /acompanhamento|cobrança|concilia/);
});

test("trial and pending copy takes precedence over free or courtesy labels", () => {
  for (const state of ["active", "active_no_renewal"])
    assert.match(
      referralIneligibilityCopy([free], { state, blocks_upgrade: true }),
      /teste grátis/,
    );
  assert.match(
    referralIneligibilityCopy([free], { state: "review", blocks_upgrade: true }),
    /Minha assinatura/,
  );
  assert.equal(
    referralIneligibilityCopy([free], { state: "ended", blocks_upgrade: false }),
    referralIneligibilityCopy([free]),
  );
});

test("courtesy and free plans show the approved paid-plan requirement", () => {
  assert.equal(
    referralIneligibilityCopy([courtesy]),
    "Você está no período de cortesia. Para participar do programa de indicação, é necessário ter uma assinatura paga do Plano Profissional.",
  );
  assert.equal(
    referralIneligibilityCopy([free]),
    "Você está no plano gratuito. Para participar do programa de indicação, é necessário ter uma assinatura paga do Plano Profissional.",
  );
  assert.equal(referralIneligibilityCopy([free, courtesy]), referralIneligibilityCopy([courtesy]));
});

test("missing data and active paid plans retain the generic restriction", () => {
  for (const subscriptions of [undefined, [paid], [free, paid], [courtesy, paid]]) {
    assert.equal(referralIneligibilityCopy(subscriptions), null);
  }
});

test("loaded accounts without active professional benefits receive the free-plan message", () => {
  for (const subscriptions of [
    [],
    [{ ...paid, status: "inativa" }],
    [{ ...courtesy, status: "cancelada" }],
    [{ ...courtesy, current_period_end: "2000-01-01T00:00:00Z" }],
  ])
    assert.equal(referralIneligibilityCopy(subscriptions), referralIneligibilityCopy([free]));
});
