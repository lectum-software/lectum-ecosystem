import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "../app/app/professional/billing/components/use-stripe-operation.test.mjs";

test("pending enrollment recovery precedes SDK availability and requires explicit cancellation", () => {
  const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
  const route = read("../app/app/professional/billing/checkout/logic.tsx");
  assert.ok(
    route.indexOf("isStripeReferralOnboardingPending(config.data") <
      route.indexOf("config.data.enabled"),
  );
  const action = read("../app/app/professional/billing/components/pending-referral-action.tsx");
  assert.match(action, /useState\(false\)/);
  assert.match(action, /onClick=\{\(\) => cancel.mutate\(\)\}/);
  assert.match(action, /Confirmar encerramento/);
  assert.match(action, /invalidateQueries/);
  const resume = read("../app/app/professional/billing/components/resume-referral.tsx");
  assert.match(resume, /current.isFetchedAfterMount/);
  assert.match(resume, /router.replace\(destination\)/);
});

test("pending referral continues registration without a menu of onboarding steps", () => {
  const form = readFileSync(
    new URL("../app/app/professional/billing/components/stripe-payment-form.tsx", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(
    form,
    /Concluir endereço de cobrança|Validar registro profissional|Indicação registrada/,
  );
  assert.match(form, /Continuando seu cadastro/);
});

test("shared referral rules explain qualification, sequential credits and cancellation", () => {
  const rules = readFileSync(
    new URL("../components/billing/referral-rules-content.tsx", import.meta.url),
    "utf8",
  );
  assert.match(rules, /text-sm leading-7 text-foreground/);
  assert.doesNotMatch(rules, /text-muted|única ver|chekcout/);
  assert.match(rules, /em dia e com renovação ativa/);
  assert.match(rules, /primeiro pagamento precisa ser confirmado até 60 dias/);
  assert.match(rules, /90 dias contados do início/);
  assert.match(rules, /um crédito por ciclo, sem sobreposição/);
  assert.match(rules, /dois créditos liberados cobrem dois ciclos mensais consecutivos/);
  assert.match(rules, /benefícios já conquistados serão preservados/);
  for (const consumer of [
    "../components/billing/referral-rules-modal.tsx",
    "../app/indicacoes/regras/page.tsx",
  ]) {
    assert.match(readFileSync(new URL(consumer, import.meta.url), "utf8"), /<ReferralRulesContent/);
  }
});

test("referral status collapses when empty and explains the available benefit", () => {
  const form = readFileSync(
    new URL("../app/app/professional/billing/components/stripe-payment-form.tsx", import.meta.url),
    "utf8",
  );
  assert.match(form, /className="text-sm leading-6 empty:hidden"\s+role="status"/);
  assert.match(form, /Código disponível para 30 dias grátis\./);
  assert.doesNotMatch(form, /min-h-12 text-sm leading-6/);
});

test("referral disclosure starts collapsed above the separate card surface", () => {
  const form = readFileSync(
    new URL("../app/app/professional/billing/components/stripe-payment-form.tsx", import.meta.url),
    "utf8",
  );
  const checkout = readFileSync(
    new URL("../app/app/professional/billing/checkout/stripe-logic.tsx", import.meta.url),
    "utf8",
  );
  assert.match(form, /\[referralExpanded, setReferralExpanded\] = useState\(false\)/);
  assert.match(form, /<details[\s\S]*?open=\{referralExpanded\}[\s\S]*?<summary/);
  assert.match(form, /<ChevronDown[\s\S]*?group-open:rotate-180/);
  assert.ok(form.indexOf("</details>") < form.indexOf("{cardHeader}"));
  assert.ok(form.indexOf("{cardHeader}") < form.indexOf("<PaymentElement"));
  assert.match(checkout, /<StripePaymentForm[\s\S]*?cardHeader=\{/);
  assert.equal((form.match(/name="code"/g) ?? []).length, 1);
});

test("collapsed referral preserves consent and exposes validation errors", () => {
  const form = readFileSync(
    new URL("../app/app/professional/billing/components/stripe-payment-form.tsx", import.meta.url),
    "utf8",
  );
  assert.match(
    form,
    /if \(!\(await referralForm.hook.trigger\("code"\)\)\) \{\s*setReferralExpanded\(true\)/,
  );
  assert.doesNotMatch(form, /identity_ready|Completar CPF e CRP|Complete seu CPF e CRP/);
  assert.doesNotMatch(form, /referralExpanded\s*\?\s*\(/);
  assert.doesNotMatch(form, /onToggle=[\s\S]*?reset\(/);
  assert.match(form, /name="accepted"/);
  assert.match(form, /canConfirm && !actionOnly && showReferral/);
});

test("one explicit final consent follows the card and rules stay inside the checkout", async () => {
  const form = readFileSync(
    new URL("../app/app/professional/billing/components/stripe-payment-form.tsx", import.meta.url),
    "utf8",
  );
  const hook = readFileSync(
    new URL("../app/app/professional/billing/components/use-referral-consent.ts", import.meta.url),
    "utf8",
  );
  assert.equal((form.match(/name="accepted"/g) ?? []).length, 1);
  assert.ok(form.indexOf("<PaymentElement") < form.indexOf('name="accepted"'));
  assert.doesNotMatch(
    form.slice(form.indexOf("<details"), form.indexOf("</details>")),
    /CheckboxController|<a\s/,
  );
  assert.match(form, /requiresAcceptance = kind === "checkout" && !actionOnly/);
  assert.match(form, /trigger\("accepted"\)/);
  assert.match(form, /!busy && acceptanceError\) setFocus\("accepted"\)/);
  assert.match(
    form,
    /aria-haspopup="dialog"[\s\S]*?event.preventDefault\(\)[\s\S]*?event.stopPropagation\(\)[\s\S]*?setRulesOpen\(true\)/,
  );
  assert.doesNotMatch(form, /target="_blank"/);
  assert.match(form.replace(/\s+/g, " "), /primeira cobrança somente após os 30 dias grátis\./);
  assert.match(form, /Insira abaixo o código de indicação que você recebeu\./);
  assert.match(
    form,
    /Autorizo a assinatura mensal no valor informado e sua renovação automática\./,
  );
  assert.match(hook, /accepted: false/);
  assert.match(hook, /previousCode.current === code[\s\S]*?setValue\("accepted", false\)/);
  const { referralConsentSchema: createSchema } = await import("./referral-code.ts");
  for (const code of ["", "TULIOAB23"]) {
    assert.equal(createSchema(true).safeParse({ code, accepted: false }).success, false);
    assert.equal(createSchema(true).safeParse({ code, accepted: true }).success, true);
  }
  assert.equal(createSchema(false).safeParse({ code: "", accepted: false }).success, true);
  assert.equal(createSchema(true).safeParse({ code: "!", accepted: true }).success, false);
});
