import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useForm } from "react-hook-form";
import { sourceRoot } from "../../../scripts/register-source-modules.mjs";
import { editOtpValue, isCompleteOtpValue, normalizeOtpValue } from "./otp/value.ts";

const { InputController } = await import("./input/index.tsx");
const { OtpController } = await import("./otp/index.tsx");
const { Container } = await import("./container.tsx");
const { SelectController } = await import("./select/index.tsx");
const { TextareaController } = await import("./textarea/index.tsx");
const { Input } = await import("../../registry/new-york-v4/ui/input.tsx");

test("billing address uses the same resting field typography as profile forms", () => {
  const source = readFileSync(
    new URL("../../app/app/professional/billing/address/logic.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /<AddressForm\s+className="lectum-profile-fields\s/);
});

function PlaceholderTextarea() {
  const { control } = useForm({ defaultValues: { bio: "" } });
  return createElement(TextareaController, {
    control,
    name: "bio",
    placeholder: "Sua apresentação",
  });
}

test("shared placeholders match custom select typography without reducing mobile input font", async (t) => {
  const html = renderToStaticMarkup(
    createElement(
      "main",
      null,
      createElement(Input, { placeholder: "Ex.: Rua das Flores" }),
      createElement(PlaceholderTextarea),
      createElement(SelectField, {
        useCustomSelect: true,
        searchable: true,
        searchMode: "dropdown",
        placeholder: "Selecione o estado",
        options: [],
      }),
    ),
  );
  assert.equal((html.match(/placeholder:text-sm/g) ?? []).length, 2);
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Browser harness not configured");
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const tailwind = createRequire(require.resolve("@tailwindcss/postcss"));
  const { compile } = tailwind("@tailwindcss/node");
  const { Scanner } = tailwind("@tailwindcss/oxide");
  const globals = new URL("../../app/globals.css", import.meta.url);
  const compiler = await compile(readFileSync(globals, "utf8"), {
    base: path.dirname(fileURLToPath(globals)),
    onDependency() {},
  });
  const css = compiler.build(
    new Scanner({ sources: [] }).scanFiles([{ content: html, extension: "html" }]),
  );
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        hasTouch: width === 390,
      });
      await page.setContent(
        `<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style>${html}`,
      );
      const expected = await page.locator('[role="combobox"] span').evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.fontSize, s.fontFamily, s.fontWeight, s.color];
      });
      for (const field of await page.locator("input,textarea").all()) {
        assert.deepEqual(
          await field.evaluate((el) => {
            const s = getComputedStyle(el, "::placeholder");
            return [s.fontSize, s.fontFamily, s.fontWeight, s.color];
          }),
          expected,
        );
        await field.focus();
        if (width === 390)
          assert.ok(await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 16));
      }
      await page.locator("main").evaluate((el) => {
        document.activeElement?.blur();
        el.classList.add("lectum-profile-fields");
        for (const [name, value] of Object.entries({
          zip: "01001-000",
          street: "Rua de teste",
          number: "55",
          district: "Centro",
        })) {
          const input = document.createElement("input");
          input.name = name;
          input.value = value;
          input.className = "text-sm";
          el.append(input);
        }
        for (const type of ["tel", "date", "number"]) {
          const input = document.createElement("input");
          input.type = type;
          input.className = "text-sm";
          el.append(input);
        }
        const select = document.createElement("select");
        select.className = "text-sm";
        const option = document.createElement("option");
        option.textContent = "Selecione";
        select.append(option);
        el.append(select);
      });
      for (const field of await page.locator("input,textarea,select").all()) {
        assert.equal(
          await field.evaluate((el) => getComputedStyle(el).fontSize),
          expected[0],
          "Profile fields match the smaller selector size at rest",
        );
        await field.focus();
        if (width === 390)
          assert.ok(await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 16));
        await field.blur();
      }
      if (process.env.LECTUM_QA_SCREENSHOTS)
        await page.screenshot({
          path: path.join(process.env.LECTUM_QA_SCREENSHOTS, `profile-font-size-${width}.png`),
          fullPage: true,
        });
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test("global focus protection is loaded without disabling manual viewport zoom", () => {
  for (const app of ["frontend", "admin"]) {
    const root = new URL(
      `../../../${app === "frontend" ? "" : "../admin/"}src/app/`,
      import.meta.url,
    );
    const globals = readFileSync(new URL("globals.css", root), "utf8");
    const viewport = readFileSync(new URL("layout.tsx", root), "utf8");
    const guard = readFileSync(new URL("focus-zoom.css", root), "utf8");
    assert.match(globals, /@import "\.\/focus-zoom.css"/);
    assert.doesNotMatch(viewport, /maximumScale|userScalable:\s*false/);
    assert.match(guard, /any-pointer: coarse/);
    assert.match(guard, /font-size: max\(16px,/);
    assert.doesNotMatch(guard, /touch-action:\s*none|transform:|zoom:/);
  }
});

test("real fields keep focus readable across mobile screens without resetting manual zoom", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Browser harness not configured");
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const tailwind = createRequire(require.resolve("@tailwindcss/postcss"));
  const { compile } = tailwind("@tailwindcss/node");
  const { Scanner } = tailwind("@tailwindcss/oxide");
  const html = `<main class="mx-auto max-w-md space-y-4 p-4">
    ${renderToStaticMarkup(createElement(SearchField))}
    ${renderToStaticMarkup(createElement(PasswordField))}
    ${renderToStaticMarkup(createElement(CodeField, { value: "" }))}
    <textarea aria-label="Descricao" class="text-sm w-full">Descricao</textarea>
    <select aria-label="Opcao" class="text-sm w-full"><option>Opcao</option></select>
    <div contenteditable="plaintext-only" class="text-xs" aria-label="Comentario">Comentario</div>
    <input type="date" aria-label="Data" class="text-xs w-full">
    <p id="copy" class="text-sm">Texto de conteudo preservado</p>
    <input id="checkbox" type="checkbox" class="text-xs">
    <div id="readonly" contenteditable="false" class="text-xs">Somente leitura</div>
    </main>`;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const app of ["frontend", "admin"]) {
      const globals = new URL(
        `../../../${app === "frontend" ? "" : "../admin/"}src/app/globals.css`,
        import.meta.url,
      );
      const compiler = await compile(readFileSync(globals, "utf8"), {
        base: path.dirname(fileURLToPath(globals)),
        onDependency() {},
      });
      const css = compiler.build(
        new Scanner({ sources: [] }).scanFiles([{ content: html, extension: "html" }]),
      );
      for (const [width, hasTouch] of [
        [320, true],
        [390, true],
        [844, true],
        [1024, true],
        [1440, false],
      ]) {
        const page = await browser.newPage({
          viewport: { width, height: 900 },
          hasTouch,
          isMobile: hasTouch,
        });
        await page.setContent(
          `<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style>${html}`,
        );
        const inputs = page.locator(
          'input:not([type="checkbox"]),textarea,select,[contenteditable="plaintext-only"]',
        );
        for (const input of await inputs.all()) {
          const before = await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
          if (hasTouch) assert.ok(before >= 16, `${app} ${width}: font ${before}`);
          await input.focus();
          assert.equal(
            await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
            before,
          );
        }
        const otp = await page
          .locator('input[autocomplete="one-time-code"]')
          .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        if (hasTouch) assert.ok(otp > 16, "OTP retains its larger type");
        assert.equal(
          await page.locator("#copy").evaluate((el) => getComputedStyle(el).fontSize),
          width < 768 ? "13.125px" : "14px",
        );
        assert.ok(
          (await page
            .locator("#readonly")
            .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))) < 16,
        );
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
        );
        if (!hasTouch)
          assert.equal(
            await page
              .locator('input[type="password"]')
              .evaluate((el) => getComputedStyle(el).fontSize),
            "14px",
          );
        await page.evaluate(() => {
          document.activeElement.blur();
          window.scrollTo(0, 0);
        });
        if (process.env.LECTUM_QA_SCREENSHOTS)
          await page.screenshot({
            path: path.join(process.env.LECTUM_QA_SCREENSHOTS, `focus-zoom-${app}-${width}.png`),
            fullPage: true,
          });
        if (hasTouch) {
          const cdp = await page.context().newCDPSession(page);
          await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
          assert.ok((await page.evaluate(() => visualViewport.scale)) > 1.5);
        }
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});
const { FALLBACK_COMMUNITY_PALETTE } = await import(
  "../../app/app/community/[slug]/modules/palette.ts"
);
const { resolveCommunityOptions } = await import(
  "../../app/app/community/[slug]/post/new/modules/create-post-support.ts"
);

test("comunidade geral fica por último com descrição, preservando o catálogo", () => {
  const communities = [
    { name: "Saúde Mental em Geral", slug: "saude-mental-em-geral", visual_primary_color: null },
    { name: "TDAH: Encontrando seu Ritmo", slug: "tdah", visual_primary_color: null },
    {
      name: "Ansiedade em Equilíbrio",
      slug: "ansiedade-em-equilibrio",
      visual_primary_color: null,
    },
  ];
  const original = structuredClone(communities);
  const options = resolveCommunityOptions(communities);
  assert.deepEqual(
    options.map((option) => option.value),
    ["ansiedade-em-equilibrio", "tdah", "saude-mental-em-geral"],
  );
  assert.equal(options.at(-1).description, "Não sabe onde postar? Publique aqui.");
  assert.equal(options.at(-1).separatorBefore, true);
  assert.equal(options[0].separatorBefore, undefined);
  assert.equal(options[0].description, undefined);
  assert.deepEqual(communities, original);
  assert.deepEqual(resolveCommunityOptions([]), []);
  assert.equal(resolveCommunityOptions(communities.slice(1)).length, 2);
  assert.equal(
    resolveCommunityOptions([{ ...communities[0], name: "Geral" }])[0].description,
    "Não sabe onde postar? Publique aqui.",
  );
});

test("seletor não exibe indicadores coloridos, mesmo quando a API informa uma cor", () => {
  const select = readFileSync(
    new URL("components/controllers/select/index.tsx", sourceRoot),
    "utf8",
  );
  assert.doesNotMatch(select, /indicatorColor|backgroundColor/);
  for (const slug of ["saude-mental-em-geral", "tdah"]) {
    for (const color of [...Object.values(FALLBACK_COMMUNITY_PALETTE), null, "", "invalid"]) {
      const community = { name: slug, slug, visual_primary_color: color };
      const [option] = resolveCommunityOptions([community]);
      assert.equal(Object.hasOwn(option, "indicatorColor"), false);
      assert.equal(option.label, community.name);
      assert.equal(option.value, slug);
      assert.equal(community.visual_primary_color, color);
    }
  }
});

test("descrição fica na opção rolável, não no formulário ou no valor selecionado", () => {
  const select = readFileSync(
    new URL("components/controllers/select/index.tsx", sourceRoot),
    "utf8",
  );
  const view = readFileSync(
    new URL("app/app/community/[slug]/post/new/views/create-community-post.tsx", sourceRoot),
    "utf8",
  );
  assert.match(select, /max-h-56 overflow-y-auto p-1\.5[\s\S]*?\{renderFilteredOptions\(\)\}/);
  assert.match(select, /\{option\.label\}[\s\S]*?\{option\.description\}[\s\S]*?<\/button>/);
  assert.doesNotMatch(select, /selectedOption\??\.description/);
  assert.doesNotMatch(view, /Não sabe onde postar|Publique aqui/);
  assert.match(
    select,
    /option.separatorBefore && index > 0 && "mt-1.5 border-t border-border\/60 pt-1.5"/,
  );
});

function PasswordField(props) {
  const { control } = useForm({ defaultValues: { password: "" } });
  return createElement(InputController, {
    control,
    name: "password",
    id: "password",
    label: "Senha",
    type: "password",
    ...props,
  });
}
function CodeField({ value }) {
  const { control } = useForm({ defaultValues: { code: value } });
  return createElement(OtpController, { control, name: "code", label: "Código", length: 6 });
}

function SearchField() {
  const { control } = useForm({ defaultValues: { search: "Pesquisa" } });
  return createElement(InputController, {
    control,
    name: "search",
    label: "Pesquisa",
    leadingIcon: "search",
    max: 120,
    showCounter: true,
    after: createElement("div", { role: "listbox" }, "Sugestões"),
  });
}

test("lupa fica ancorada apenas ao input, sem contador ou sugestões no bloco relativo", () => {
  const html = renderToStaticMarkup(createElement(SearchField));
  const control = html.match(/<div class="relative">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(control);
  assert.match(control, /<input[^>]*id="search"/);
  const icon = control.match(/<svg[^>]*>/)?.[0];
  assert.ok(icon);
  assert.match(icon, /aria-hidden="true"/);
  assert.match(icon, /pointer-events-none/);
  assert.doesNotMatch(control, /listbox|Sugestões|8\/120/);
  assert.match(html, /<\/svg><\/div><span[^>]*>8\/120<\/span><div role="listbox">/);
  assert.match(html, /for="search"/);
  assert.match(html, /id="search-error" role="alert"/);
});

test("botão de senha não é deslocado pelo contador ou conteúdo complementar", () => {
  const html = renderToStaticMarkup(
    createElement(PasswordField, {
      max: 120,
      showCounter: true,
      after: createElement("div", null, "Ajuda complementar"),
    }),
  );
  const control = html.match(/<div class="relative">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(control);
  assert.match(control, /aria-label="Mostrar senha"/);
  assert.doesNotMatch(control, /Ajuda complementar|0\/120/);
  assert.match(html, /<\/button><\/div><span[^>]*>0\/120<\/span>/);
});

test("rótulo de senha não inclui botão, descrição nem mensagem de erro", () => {
  const html = renderToStaticMarkup(createElement(PasswordField, { description: "Descrição" }));
  const labels = [...html.matchAll(/<label\b[^>]*>(.*?)<\/label>/g)];
  assert.equal(labels.length, 1);
  assert.match(labels[0][0], /for="password"/);
  assert.match(labels[0][1], /Senha/);
  assert.doesNotMatch(labels[0][1], /button|Descrição|role="alert"|input/);
  assert.match(html, /aria-describedby="password-description"/);
});

test("mostrar senha participa do teclado e controla o campo correto", () => {
  const html = renderToStaticMarkup(createElement(PasswordField));
  const button = html.match(/<button\b[^>]*>/)?.[0];
  assert.ok(button);
  assert.match(button, /aria-controls="password"/);
  assert.match(button, /aria-label="Mostrar senha"/);
  assert.match(button, /focus-visible:ring-2/);
  assert.doesNotMatch(button, /tabindex="-1"| disabled=/);
});

test("senha desabilitada ou somente leitura não permite alternar a exposição", () => {
  for (const props of [{ disabled: true }, { readOnly: true }]) {
    const html = renderToStaticMarkup(createElement(PasswordField, props));
    assert.match(html.match(/<button\b[^>]*>/)?.[0] ?? "", /disabled=""/);
  }
});

test("grupo sem htmlFor não cria label inválido e mantém slot de erro", () => {
  const html = renderToStaticMarkup(
    createElement(
      Container,
      {
        name: "code",
        htmlFor: "code",
        label: "Código",
        skipHtmlFor: true,
        error: "Confira o código",
      },
      createElement("fieldset", { "aria-label": "Código" }),
    ),
  );
  assert.doesNotMatch(html, /<label/);
  assert.match(html, /id="code-error" role="alert">Confira o código/);
  assert.match(html, /min-h-4/);
});

test("OTP preserva as casas ao apagar e substituir um dígito central", () => {
  assert.equal(editOtpValue("123456", 2, "", 6), "12 456");
  assert.equal(editOtpValue("12 456", 2, "9", 6), "129456");
  assert.equal(editOtpValue("12 456", 1, "", 6), "1  456");
});

test("OTP preserva zero inicial e casas vazias iniciais", () => {
  assert.equal(editOtpValue("012345", 0, "", 6), " 12345");
  assert.equal(editOtpValue(" 12345", 0, "0", 6), "012345");
  assert.equal(editOtpValue("", 5, "7", 6), "     7");
});

test("OTP cola código completo ou parcial sem ultrapassar as casas", () => {
  assert.equal(editOtpValue("", 0, "012-345", 6), "012345");
  assert.equal(editOtpValue("123456", 2, "78901234", 6), "127890");
  assert.equal(editOtpValue("123456", 2, "9", 6), "129456");
  assert.equal(editOtpValue("123456", 6, "9", 6), "123456");
});

test("OTP incompleto nunca fica apto ao envio, mesmo com seis posições", () => {
  for (const value of ["", "12345", "12 456", " 12345", "1234567", "12a456"]) {
    assert.equal(isCompleteOtpValue(value, 6), false);
  }
  assert.equal(isCompleteOtpValue("012345", 6), true);
  assert.equal(normalizeOtpValue("12 456", 6), "12 456");
  assert.equal(editOtpValue("123456", 5, "", 6), "12345");
  assert.equal(normalizeOtpValue("", 6), "");
});

test("controller renderiza a lacuna na posição original, sem deslocar os demais dígitos", () => {
  const html = renderToStaticMarkup(createElement(CodeField, { value: "12 456" }));
  assert.deepEqual(
    [...html.matchAll(/<input\b[^>]*value="([^"]*)"/g)].map((match) => match[1]),
    ["1", "2", "", "4", "5", "6"],
  );
  assert.match(html, /autoComplete="one-time-code"/);
});

test("confirmação descarta caches de sessão sem afrouxar o guard", () => {
  const logic = readFileSync(new URL("app/auth/verify-email/logic.tsx", sourceRoot), "utf8");
  const setter = readFileSync(new URL("hooks/user-set/index.tsx", sourceRoot), "utf8");
  assert.match(logic, /useUserSet\("\/app", \{ reloadAfterSet: true \}\)/);
  assert.match(logic, /isCompleteOtpValue\(code, CODE_LENGTH\)/);
  assert.ok(
    setter.indexOf("dispatch(userActions.create(data))") <
      setter.indexOf("window.location.replace(target)"),
  );
  assert.ok(
    setter.indexOf("resolveAuthRedirect(data") < setter.indexOf("window.location.replace(target)"),
  );
});

function SelectField(props) {
  const { control } = useForm({ defaultValues: { selection: null } });
  return createElement(SelectController, {
    control,
    name: "selection",
    label: "Opção",
    description: "Escolha uma opção",
    ...props,
  });
}

test("select mantém nome e descrição separados em todas as variantes", () => {
  for (const props of [
    {},
    { useCustomSelect: true },
    { searchable: true },
    { searchable: true, searchMode: "dropdown" },
  ]) {
    const html = renderToStaticMarkup(createElement(SelectField, props));
    const label = html.match(/<label\b[^>]*>(.*?)<\/label>/)?.[1] ?? "";
    assert.match(label, /Opção/);
    assert.doesNotMatch(label, /Escolha uma opção|button|input|select/);
    assert.match(html, /aria-describedby="selection-description"/);
    assert.match(
      renderToStaticMarkup(createElement(SelectField, { ...props, disabled: true })),
      /disabled=""/,
    );
  }
});

test("opções usam click nativo para teclado/toque e Escape devolve o foco", () => {
  const source = readFileSync(new URL("select/index.tsx", import.meta.url), "utf8");
  const mouseHandlers = [...source.matchAll(/onMouseDown=\{([^}]+)\}/g)];
  assert.equal(mouseHandlers.length, 2);
  for (const [, handler] of mouseHandlers) {
    assert.match(handler, /event.preventDefault\(\)/);
    assert.doesNotMatch(handler, /field.onChange/);
  }
  assert.match(source, /onClick=\{\(\) => \{\s*field.onChange\(option.value\)/);
  assert.match(source, /onClick=\{\(\) => \{\s*field.onChange\(null\)/);
  assert.match(source, /event.key !== "Escape"/);
  assert.match(source, /querySelector<HTMLElement>\('\[role="combobox"\]'\)\?\.focus\(\)/);
  assert.match(source, /removeEventListener\("keydown", handleEscape, true\)/);
});

const { PhoneController } = await import("./phone/index.tsx");

function PhoneField({ countryCode, value, separateCountry = true, ...props }) {
  const { control } = useForm({ defaultValues: { countryCode, phone: value } });
  return createElement(PhoneController, {
    control,
    name: "phone",
    label: "WhatsApp",
    ...(separateCountry
      ? {
          countryCodeName: "countryCode",
          countryCodeOptions: [
            { value: "55", label: "Brasil (+55)" },
            { value: "49", label: "Alemanha (+49)" },
          ],
        }
      : {}),
    ...props,
  });
}

for (const [countryCode, value] of [
  ["49", "1234567890123"],
  ["55", "5512345678901"],
  ["49", "1234567890123456"],
]) {
  test(`campo nacional com DDI ${countryCode} conserva os ${value.length} dígitos exibidos`, () => {
    const html = renderToStaticMarkup(createElement(PhoneField, { countryCode, value }));
    const input = html.match(/<input\b[^>]*name="phone"[^>]*>/)?.[0] ?? "";
    const displayed = input.match(/value="([^"]*)"/)?.[1] ?? "";
    assert.equal(displayed.replace(/\D/g, ""), value);
    assert.doesNotMatch(displayed, /\+55/);
  });
}

test("campo BR nacional mantém máscara conhecida sem confundir DDD55 com o país", () => {
  const html = renderToStaticMarkup(
    createElement(PhoneField, { countryCode: "55", value: "55999999999" }),
  );
  assert.match(html, /name="phone"[^>]*value="\(55\) 99999-9999"/);
});

test("controller sem seletor conserva contrato legado de exibição e bloqueio", () => {
  const html = renderToStaticMarkup(
    createElement(PhoneField, {
      value: "5511999999999",
      separateCountry: false,
      disabled: true,
    }),
  );
  assert.match(html, /value="\+55 \(11\) 99999-9999"/);
  assert.match(html, /disabled=""/);
  assert.doesNotMatch(html, /<select/);
});
