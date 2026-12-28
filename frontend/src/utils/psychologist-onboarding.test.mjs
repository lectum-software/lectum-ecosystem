import "../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";

test("registration guard reuses successful cache without requiring a fetch after mount", () => {
  const source = readFileSync(new URL("../templates/private/index.tsx", import.meta.url), "utf8");
  assert.match(source, /staleTime: 60_000,\s*refetchOnMount: true/);
  assert.match(source, /const registrationCheckReady = addressCheck\.isSuccess;/);
  assert.doesNotMatch(source, /isFetchedAfterMount/);
});

// Real QueryClient lifecycle; deterministic query inputs, no replacement API endpoint.
test("cold start keeps the same loading shell and navigation through registration", () => {
  const source = readFileSync(new URL("../templates/private/index.tsx", import.meta.url), "utf8");
  const loading = source.slice(
    source.indexOf("if (isSessionLoading || isRegistrationLoading)"),
    source.indexOf("if (!hasToken && allowAnonymous)"),
  );
  assert.match(loading, /LoadingState label="Carregando sua sessão"/);
  assert.match(loading, /navigationAwarePageShellClassName/);
  assert.match(loading, /style=\{pageShellStyle\}/);
  assert.match(loading, /\{navigationMarkup\}/);
  assert.doesNotMatch(loading, /\{children\}/);
  assert.doesNotMatch(source, /Verificando a próxima etapa do cadastro/);
});

test("registration loading cannot mask session errors, reset or registration retry", () => {
  const source = readFileSync(new URL("../templates/private/index.tsx", import.meta.url), "utf8");
  assert.match(
    source,
    /const isRegistrationLoading =\s*registrationBlocksPage &&\s*!addressCheck.isError &&\s*!shouldShowSessionError &&\s*!shouldRedirectToNeedReset;/,
  );
  const error = source.slice(source.indexOf("if (registrationBlocksPage)"));
  assert.match(error, /Não foi possível conferir seu cadastro/);
  assert.match(error, /addressCheck.refetch\(\)/);
  assert.match(error, /\{navigationMarkup\}/);
  assert.ok(error.indexOf("return (") < error.indexOf("{children}"));
});

for (const scenario of ["fresh", "stale", "invalidated", "empty", "error"]) {
  test(`registration navigation cache: ${scenario}`, async (t) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    t.after(() => client.clear());
    const key = ["registration-regression"];
    if (scenario !== "empty") {
      client.setQueryData(
        key,
        { ready: true },
        {
          updatedAt: Date.now() - (scenario === "stale" || scenario === "error" ? 61_000 : 0),
        },
      );
    }
    if (scenario === "invalidated") await client.invalidateQueries({ queryKey: key });
    let calls = 0;
    let finish;
    const response = new Promise((resolve) => {
      finish = resolve;
    });
    const observer = new QueryObserver(client, {
      queryKey: key,
      staleTime: 60_000,
      refetchOnMount: true,
      queryFn: async () => {
        calls++;
        await response;
        if (scenario === "error") throw new Error("local query failure");
        return { ready: true };
      },
    });
    const unsubscribe = observer.subscribe(() => {});
    t.after(unsubscribe);
    assert.equal(calls, scenario === "fresh" ? 0 : 1);
    assert.equal(observer.getCurrentResult().isSuccess, scenario !== "empty");
    finish();
    if (scenario !== "fresh") {
      await new Promise((resolve) => {
        const stop = observer.subscribe((result) => {
          if (!result.isFetching) {
            stop();
            resolve();
          }
        });
      });
    }
    assert.equal(observer.getCurrentResult().isSuccess, scenario !== "error");
    if (scenario === "fresh") {
      unsubscribe();
      const nextPage = new QueryObserver(client, observer.options);
      const stop = nextPage.subscribe(() => {});
      assert.equal(nextPage.getCurrentResult().isSuccess, true);
      assert.equal(calls, 0);
      stop();
    }
  });
}

test("onboarding mutations invalidate cached billing and session", () => {
  for (const caller of ["psychologist-billing", "psychologist-whatsapp-verification"]) {
    const source = readFileSync(
      new URL(`../api/callers/${caller}/index.tsx`, import.meta.url),
      "utf8",
    );
    const mutation = source.slice(
      source.indexOf(caller === "psychologist-billing" ? "const address =" : "const confirm ="),
    );
    assert.match(
      mutation,
      /invalidateQueries\(\{ queryKey: keys\.psychologistBilling\.current\(\)/,
    );
    assert.match(mutation, /auth_hydrate/);
  }
});

const {
  getPaidSubscriptionNextPath,
  getProfessionalRegistrationRequirementPath,
  getPsychologistPaidOnboardingRequirementPath,
  getPsychologistRegistrationEntryPath,
  getAfterPhoneVerificationPath,
  isPaidRegistryVerificationComplete,
  PSYCHOLOGIST_ONBOARDING_PATHS: paths,
} = await import("./psychologist-onboarding.ts");
const { getProfileBillingAddress } = await import("./upgrade-address.ts");

test("etapas de endereco e registro retomam resolvedor comum, nunca checkout", () => {
  const address = readFileSync(
    new URL("../app/app/professional/billing/address/logic.tsx", import.meta.url),
    "utf8",
  );
  const registry = readFileSync(
    new URL("../app/psychologist/cfp/logic.tsx", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(address, /data\.next_path === "\/app\/profissional\/cfp"/);
  assert.match(address, /PSYCHOLOGIST_ONBOARDING_PATHS\.completion/);
  assert.match(registry, /router\.replace\(nextStepHref\)/);
  assert.doesNotMatch(registry, /assinatura\/pagamento/);
});
const { rememberBillingCompletion, readBillingCompletion } = await import(
  "./billing-completion-intent.ts"
);

test("completion intent is isolated by account, expires and preserves prior benefits", (t) => {
  const storage = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  });
  t.mock.timers.enable({ apis: ["Date"] });
  rememberBillingCompletion("initial", "signup", {});
  rememberBillingCompletion("upgrade", "upgrade", { verified_badge: true });
  assert.equal(readBillingCompletion("initial").mode, "signup");
  assert.equal(readBillingCompletion("upgrade").mode, "upgrade");
  assert.equal(readBillingCompletion("upgrade").previousFeatures.verified_badge, true);
  assert.equal(readBillingCompletion("other"), null);
  t.mock.timers.tick(86400001);
  assert.equal(readBillingCompletion("upgrade"), null);
});

const subscription = {
  status: "ativa",
  source: "mercadopago",
  plan: { slug: "profissional", active: true },
};
const user = {
  role: "psicologo",
  psychologist_profile: { whatsapp: "5511999999999", crp_status: "aprovado" },
};

test("upgrade completo vai aos beneficios, sem repetir dados nem perfil", () => {
  assert.equal(getPaidSubscriptionNextPath(user, subscription, true), paths.completion);
});
test("dados faltantes seguem endereco, WhatsApp e registro nesta ordem", () => {
  const empty = { role: "psicologo", psychologist_profile: {} };
  assert.equal(getPaidSubscriptionNextPath(empty, subscription, false), paths.billingAddress);
  assert.equal(getPaidSubscriptionNextPath(empty, subscription, true), paths.phone);
  assert.equal(
    getPaidSubscriptionNextPath(
      { ...user, psychologist_profile: { whatsapp: "5511999999999" } },
      subscription,
      true,
    ),
    paths.cfp,
  );
});

test("indicacao confirmada segue endereco, WhatsApp, registro e perfil sem assinatura ativa", () => {
  for (const current of [
    null,
    { ...subscription, status: "inativa" },
    {
      ...subscription,
      plan: { slug: "gratuito", active: true },
    },
  ]) {
    const pending = { role: "psicologo", psychologist_profile: {} };
    assert.equal(getPaidSubscriptionNextPath(pending, current, false, true), paths.billingAddress);
    assert.equal(getPaidSubscriptionNextPath(pending, current, true, true), paths.phone);
    pending.psychologist_profile.whatsapp = "5511999999999";
    assert.equal(getPaidSubscriptionNextPath(pending, current, true, true), paths.cfp);
    pending.psychologist_profile.crp_status = "aprovado";
    assert.equal(getPaidSubscriptionNextPath(pending, current, true, true), paths.profileSetup);
  }
});

test("retomada exige capacidade do servidor e nao concede beneficios", () => {
  assert.equal(getPaidSubscriptionNextPath(user, null, true), paths.plans);
  assert.equal(getPaidSubscriptionNextPath(user, null, true, false), paths.plans);
  assert.equal(getPaidSubscriptionNextPath({ role: "paciente" }, null, true, true), paths.plans);
  assert.equal(getPaidSubscriptionNextPath(null, null, true, true), paths.plans);
  assert.equal(getPaidSubscriptionNextPath(user, null, undefined, true), paths.billingAddress);
  assert.equal(
    getPaidSubscriptionNextPath(
      {
        ...user,
        psychologist_profile: {
          whatsapp: " ",
          crp_status: "aprovado",
        },
      },
      null,
      true,
      true,
    ),
    paths.phone,
  );
  assert.equal(
    getPaidSubscriptionNextPath(
      {
        ...user,
        psychologist_profile: {
          whatsapp: "5511999999999",
          crp_status: "rejeitado",
          cfp_verified_at: "2026-01-01",
        },
      },
      null,
      true,
      true,
    ),
    paths.cfp,
  );
});

test("navegacao fica bloqueada por endereco, WhatsApp e registro, nunca por perfil incompleto", () => {
  for (const current of [null, subscription]) {
    const account = { role: "psicologo", psychologist_profile: {} };
    const billing = {
      current,
      referral_registration_pending: !current,
      billing_address_complete: false,
    };
    assert.equal(
      getProfessionalRegistrationRequirementPath(account, billing),
      paths.billingAddress,
    );
    billing.billing_address_complete = true;
    assert.equal(getProfessionalRegistrationRequirementPath(account, billing), paths.phone);
    account.psychologist_profile.whatsapp = "5511999999999";
    assert.equal(getProfessionalRegistrationRequirementPath(account, billing), paths.cfp);
    account.psychologist_profile.crp_status = "aprovado";
    assert.equal(getProfessionalRegistrationRequirementPath(account, billing), null);
  }
});

test("bloqueio de cadastro nao transforma plano gratuito, paciente ou tentativa cancelada em assinatura", () => {
  const pending = { role: "psicologo", psychologist_profile: {} };
  for (const current of [
    null,
    { ...subscription, status: "cancelada" },
    {
      ...subscription,
      plan: { slug: "gratuito" },
    },
  ])
    assert.equal(getProfessionalRegistrationRequirementPath(pending, { current }), null);
  assert.equal(
    getProfessionalRegistrationRequirementPath(
      { role: "paciente" },
      {
        current: subscription,
        referral_registration_pending: true,
      },
    ),
    null,
  );
});
test("aprovacao automatica, manual ou cortesia ativa dispensa nova consulta", () => {
  assert.equal(isPaidRegistryVerificationComplete({ cfp_verified_at: "2026-01-01" }), true);
  assert.equal(isPaidRegistryVerificationComplete({ crp_status: "aprovado" }), true);
  assert.equal(isPaidRegistryVerificationComplete({}), false);
  assert.equal(
    getPaidSubscriptionNextPath(
      { ...user, psychologist_profile: { whatsapp: "5511999999999" } },
      { ...subscription, source: "admin_grant" },
      false,
    ),
    paths.completion,
  );
});

test("cortesia ativa nao reabre verificacao no acesso normal ou apos WhatsApp", () => {
  const granted = {
    role: "psicologo",
    psychologist_profile: {
      whatsapp: "5511999999999",
      crp_status: "pendente",
      cfp_verified_at: null,
      subscriptions: [{ ...subscription, source: "admin_grant" }],
    },
  };
  assert.equal(getPsychologistPaidOnboardingRequirementPath(granted), null);
  assert.equal(getPsychologistRegistrationEntryPath(granted, "/app"), "/app");
  assert.equal(getAfterPhoneVerificationPath(granted), paths.profileSetup);
});

test("sem aprovacao persistida, assinatura antiga isolada nao comprova verificacao", () => {
  for (const invalid of [
    { ...subscription, source: "admin_grant", status: "inativa" },
    { ...subscription, source: "admin_grant", current_period_end: "2000-01-01" },
    subscription,
  ])
    assert.equal(isPaidRegistryVerificationComplete({}, invalid), false);
});
test("aprovacao da cortesia persiste apos vencimento e no novo upgrade", () => {
  const expired = {
    ...subscription,
    source: "admin_grant",
    status: "cancelada",
    current_period_end: "2000-01-01",
  };
  assert.equal(isPaidRegistryVerificationComplete(user.psychologist_profile, expired), true);
  assert.equal(isPaidRegistryVerificationComplete(user.psychologist_profile, null), true);
  assert.equal(getPaidSubscriptionNextPath(user, expired, true), paths.plans);
  assert.equal(getPaidSubscriptionNextPath(user, subscription, true), paths.completion);
});
test("reprovacao posterior prevalece sobre cortesia e evidencia automatica antiga", () => {
  assert.equal(
    isPaidRegistryVerificationComplete(
      { crp_status: "rejeitado", cfp_verified_at: "2026-01-01" },
      { ...subscription, source: "admin_grant" },
    ),
    false,
  );
});
test("assinatura pendente, expirada ou ausente nao libera beneficios", () => {
  for (const current of [
    null,
    { ...subscription, status: "inativa" },
    { ...subscription, current_period_end: "2000-01-01" },
    { ...subscription, current_period_end: "invalid" },
  ]) {
    assert.equal(getPaidSubscriptionNextPath(user, current, true), paths.plans);
  }
});
test("contrato antigo nao presume endereco fiscal e telefone vazio nao vale", () => {
  assert.equal(getPaidSubscriptionNextPath(user, subscription, undefined), paths.billingAddress);
  assert.equal(
    getPaidSubscriptionNextPath(
      { ...user, psychologist_profile: { whatsapp: " " } },
      subscription,
      true,
    ),
    paths.phone,
  );
});
test("reutiliza e normaliza endereco salvo, preservando campos ausentes", () => {
  assert.deepEqual(
    getProfileBillingAddress({
      professional_address_zip: "01310-100",
      professional_address_street: " Avenida Paulista ",
      professional_address_number: "1000",
      professional_address_state: "sp",
    }),
    {
      zip: "01310100",
      street: "Avenida Paulista",
      number: "1000",
      complement: "",
      district: "",
      city: "",
      state: "SP",
    },
  );
});
