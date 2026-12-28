import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";

const sourceRoot = new URL("../", import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolveCandidate = (candidates, baseUrl) => {
      for (const candidate of candidates) {
        const url = new URL(candidate, baseUrl);
        if (existsSync(fileURLToPath(url))) return { shortCircuit: true, url: url.href };
      }

      return null;
    };

    if (specifier.startsWith("@/")) {
      const path = specifier.slice(2);
      const resolved = resolveCandidate(
        [`${path}.ts`, `${path}.tsx`, `${path}/index.ts`, `${path}/index.tsx`],
        sourceRoot,
      );
      if (resolved) return resolved;
    }

    if (specifier.startsWith("./") || specifier.startsWith("../")) {
      const resolved = resolveCandidate(
        [`${specifier}.ts`, `${specifier}.tsx`, `${specifier}/index.ts`, `${specifier}/index.tsx`],
        context.parentURL,
      );
      if (resolved) return resolved;
    }

    return nextResolve(specifier, context);
  },
});

const { buildAuthRouteWithRedirect, getUserHomePath, resolveAuthRedirect, resolveAuthReturnTo } =
  await import("./auth-redirect.ts");
const { getPsychologistPaidOnboardingRequirementPath, getPsychologistRegistrationRequirementPath } =
  await import("./psychologist-onboarding.ts");

test("content preferences are public without exposing other profile routes", () => {
  const source = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");
  const exact = source.match(/const PUBLIC_APP_EXACT_ROUTES = \[([\s\S]*?)\];/)[1];
  const prefixes = source.match(/const PUBLIC_APP_PREFIXES = \[([\s\S]*?)\];/)[1];
  assert.match(exact, /"\/app\/perfil\/preferencias-de-conteudo"/);
  assert.doesNotMatch(exact, /"\/app\/perfil\/editar"/);
  assert.doesNotMatch(prefixes, /"\/app\/perfil\/?"/);
});

test("guard de sessão e login usam o mesmo destino sem forçar a raiz", () => {
  const source = readFileSync(
    new URL("../components/auth/auth-entry-guard.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /resolveAuthRedirect\(hidrate.data, safeReturnTo, "\/psicologos"\)/);
  assert.doesNotMatch(source, /safeReturnTo \?\? "\/"/);
});

test("Google callback starts its single-use exchange only once per mount", () => {
  const source = readFileSync(new URL("../app/auth/redirect/logic.tsx", import.meta.url), "utf8");
  assert.match(source, /const exchangeStarted = useRef\(false\)/);
  assert.match(
    source,
    /useEffect\(\(\) => \{\s*\/\/[^\n]*\n\s*if \(exchangeStarted\.current\) return;\s*exchangeStarted\.current = true;\s*mutate\(\);\s*\}, \[mutate\]\)/,
  );
  assert.doesNotMatch(source, /exchangeStarted\.current = false/);
});

test("avaliacao solicita autenticacao contextual e preserva o profissional", () => {
  const target = "/app/avaliacoes/nova?psychologist_id=professional-123";
  for (const entry of ["/auth/login", "/auth/profile-selection"]) {
    const url = new URL(buildAuthRouteWithRedirect(entry, target), "https://lectum.test");
    assert.equal(
      resolveAuthRedirect(
        { confirmed: true, role: "paciente" },
        url.searchParams.get("redirectTo"),
        "/",
      ),
      target,
    );
  }
  const proxy = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");
  assert.match(
    proxy,
    /const INLINE_AUTH_PROMPT_ROUTES = \[[\s\S]*?"\/app\/avaliacoes\/nova"[\s\S]*?\];/,
  );
  const logic = readFileSync(new URL("../app/app/reviews/new/logic.tsx", import.meta.url), "utf8");
  assert.match(
    logic,
    /useReviewEligibility\(psychologistId, hasToken && Boolean\(psychologistId\)\)/,
  );
  assert.doesNotMatch(logic, /restrictedAreaBackLink|Voltar ao perfil/);
});

test("convite de autenticacao preserva comunidade, filtros e fragmento ate o destino final", () => {
  const target = "/comunidades/top-mentores?community=ansiedade-em-equilibrio&period=all#ranking";
  for (const entry of ["/auth/login", "/auth/profile-selection"]) {
    const url = new URL(buildAuthRouteWithRedirect(entry, target), "https://lectum.test");
    const returnTo = resolveAuthReturnTo(url.searchParams.get("redirectTo"), null);
    assert.equal(returnTo, target);
    const signup = new URL(buildAuthRouteWithRedirect("/auth/register/patient", returnTo), url);
    assert.equal(
      resolveAuthRedirect(
        { confirmed: true, role: "paciente" },
        signup.searchParams.get("redirectTo"),
        "/",
      ),
      target,
    );
  }
  const source = readFileSync(new URL("../templates/private/index.tsx", import.meta.url), "utf8");
  assert.match(
    source,
    /window\.location\.pathname\}\$\{window\.location\.search\}\$\{window\.location\.hash/,
  );
  assert.match(source, /buildAuthRouteWithRedirect\(href, returnTo\)/);
  assert.doesNotMatch(source, /restrictedAreaReturnTo = normalizedPathname/);
});

test("nao usa mais boas-vindas como gate automatico para paciente", () => {
  const patientWithoutOnboarding = {
    confirmed: true,
    patient_profile: {
      onboarding_completed_at: null,
    },
    role: "paciente",
  };

  assert.equal(getUserHomePath(patientWithoutOnboarding, "/app"), "/psicologos");
  assert.equal(resolveAuthRedirect(patientWithoutOnboarding, null, "/app"), "/psicologos");
});

test("nao prende psicologo com perfil oculto na edicao de perfil", () => {
  const hiddenProfessionalPsychologist = {
    confirmed: true,
    role: "psicologo",
    psychologist_profile: {
      cfp_verified_at: "2026-08-26T00:00:00.000Z",
      crp_status: "aprovado",
      professional_address_city: "Sao Paulo",
      professional_address_district: "Centro",
      professional_address_number: "123",
      professional_address_state: "SP",
      professional_address_street: "Rua Lectum",
      professional_address_zip: "01000-000",
      published: false,
      subscriptions: [
        {
          id: "subscription-test",
          plan: {
            active: true,
            slug: "profissional",
          },
          source: "mercadopago",
          status: "ativa",
        },
      ],
      whatsapp: "+5511999999999",
    },
  };

  assert.equal(getPsychologistPaidOnboardingRequirementPath(hiddenProfessionalPsychologist), null);
  assert.equal(getPsychologistRegistrationRequirementPath(hiddenProfessionalPsychologist), null);
  assert.equal(getUserHomePath(hiddenProfessionalPsychologist, "/app"), "/psicologos");
  assert.equal(resolveAuthRedirect(hiddenProfessionalPsychologist, null, "/app"), "/psicologos");
});

test("preserva retorno de aba ou modal ao migrar do login para cadastro", () => {
  const target = "/app/comunidades/feed/publicacao/nova";

  assert.equal(
    buildAuthRouteWithRedirect("/auth/profile-selection", target),
    `/auth/profile-selection?redirectTo=${encodeURIComponent(target)}`,
  );
  assert.equal(
    buildAuthRouteWithRedirect("/auth/login?role=psicologo", target),
    `/auth/login?role=psicologo&redirectTo=${encodeURIComponent(target)}`,
  );
  assert.equal(resolveAuthReturnTo("", target), target);
  assert.equal(
    resolveAuthRedirect({ confirmed: false, role: "paciente" }, target, "/auth/verify-email"),
    `/auth/verify-email?redirectTo=${encodeURIComponent(target)}`,
  );
  assert.equal(
    resolveAuthRedirect(
      { confirmed: false, role: "paciente" },
      "https://example.com",
      null,
      target,
    ),
    `/auth/verify-email?redirectTo=${encodeURIComponent(target)}`,
  );
  assert.equal(
    resolveAuthRedirect(
      { confirmed: true, patient_profile: { onboarding_completed_at: null }, role: "paciente" },
      target,
      "/app",
    ),
    target,
  );
});

const returningPsychologist = (subscriptions, count) => ({
  confirmed: true,
  role: "psicologo",
  psychologist_profile: {
    whatsapp: "+5511999999999",
    subscriptions,
    ...(count === undefined ? {} : { _count: { subscriptions: count } }),
  },
});

for (const [name, account] of [
  ["gratuito ativo", returningPsychologist([{ status: "ativa", plan: { slug: "gratuito" } }])],
  ["plano anterior fora da janela ativa", returningPsychologist([], 1)],
  [
    "plano cancelado",
    returningPsychologist([{ status: "cancelada", plan: { slug: "profissional" } }], 1),
  ],
]) {
  test(`login de ${name} continua a navegação sem repetir a escolha do plano`, () => {
    assert.equal(resolveAuthRedirect(account, null, "/psicologos"), "/psicologos");
    assert.equal(
      resolveAuthRedirect(account, "/app/profissional/estatisticas", "/psicologos"),
      "/app/profissional/estatisticas",
    );
    assert.equal(getPsychologistPaidOnboardingRequirementPath(account), null);
  });
}

test("conta nova ainda escolhe plano; contagem histórica não concede assinatura paga", () => {
  const fresh = returningPsychologist([], 0);
  assert.equal(
    resolveAuthRedirect(fresh, null, "/psicologos"),
    "/app/profissional/assinatura/planos",
  );
  assert.equal(getPsychologistPaidOnboardingRequirementPath(returningPsychologist([], 5)), null);
});
