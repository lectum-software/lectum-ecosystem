import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("real theme modal: selection, persistence gate, catalog changes and responsive overflow", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE)
    return t.skip("Set PLAYWRIGHT_MODULE for browser verification");
  const require = createRequire(import.meta.url);
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const postcss = createRequire(require.resolve("@tailwindcss/postcss"));
  const { compile } = postcss("@tailwindcss/node");
  const { Scanner } = postcss("@tailwindcss/oxide");
  const compiler = await compile(readFileSync(path.join(root, "src/app/globals.css"), "utf8"), {
    base: path.join(root, "src/app"),
    onDependency() {},
  });
  const scanner = new Scanner({
    sources: [{ base: path.join(root, "src"), pattern: "**/*.{ts,tsx}", negated: false }],
  });
  const font = process.env.LECTUM_QA_FONT
    ? `@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${readFileSync(process.env.LECTUM_QA_FONT).toString("base64")})}:root{--font-manrope:Manrope}`
    : "";
  const css = compiler.build(scanner.scan()) + font;
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';
        import{ThemeSelectionModal}from'./src/components/content-preferences/theme-selection-modal';
        window.calls=[];window.results=[];window.fail=false;window.delay=0;
        function App(){const[open,setOpen]=useState(true),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false),[communities,setCommunities]=useState([{id:'a',name:'Ansiedade',slug:'ansiedade'},{id:'b',name:'Relacionamentos',slug:'relacionamentos'}]);window.setCommunities=setCommunities;window.setLoading=setLoading;window.setFailed=setFailed;
        async function save(value){window.calls.push(value);await new Promise(r=>setTimeout(r,window.delay));if(window.fail)throw Error('private provider error');}
        return <><button onClick={()=>setOpen(true)}>Abrir</button>{open&&<ThemeSelectionModal communities={communities} loading={loading} failed={failed} onRetry={()=>{setFailed(false);window.retried=true}} onConfirm={save} onSkip={()=>save(null)} onComplete={destination=>{window.results.push(destination);setOpen(false)}}/>}</>}
        createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);`,
      loader: "tsx",
      resolveDir: root,
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    alias: { "@": path.join(root, "src") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text}</script></body></html>`,
    }),
  );
  await page.goto("http://theme-modal.test/");
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  const choose = (name) => page.getByRole("button", { name, exact: true }).click();
  const reopen = () => choose("Abrir");
  await next.waitFor();
  assert.equal(await next.isDisabled(), true);
  await choose("Ansiedade");
  await next.click();
  await page.waitForFunction(() => window.results.length === 1);
  assert.equal(await page.evaluate(() => window.results[0]), "/comunidades/ansiedade");
  await reopen();
  await choose("Ansiedade");
  await choose("Relacionamentos");
  await page.evaluate(() => {
    window.fail = true;
  });
  await next.click();
  await page.getByText("Não foi possível salvar sua escolha. Tente novamente.").waitFor();
  assert.equal(await page.locator("dialog[open]").count(), 1);
  assert.equal(
    await page.getByRole("button", { name: "Ansiedade", exact: true }).getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(await page.getByText("private provider error").count(), 0);
  await page.evaluate(() => {
    window.fail = false;
    window.delay = 400;
  });
  await next.click();
  assert.equal(await next.isDisabled(), true);
  assert.equal(await page.getByRole("button", { name: "Pular" }).isDisabled(), true);
  await page.waitForFunction(() => window.results.length === 2);
  assert.equal(await page.evaluate(() => window.results[1]), "/");
  await reopen();
  await choose("Pular");
  await page.waitForFunction(() => window.results.length === 3);
  assert.equal(await page.evaluate(() => window.results[2]), null);
  await reopen();
  await page.evaluate(() => {
    window.delay = 0;
    window.setFailed(true);
  });
  await choose("Tentar novamente");
  assert.equal(await page.evaluate(() => window.retried), true);
  await page.evaluate(() => window.setLoading(true));
  await page.getByText("Carregando comunidades...").waitFor();
  assert.equal(await next.isDisabled(), true);
  await page.evaluate(() => {
    window.setLoading(false);
    window.setCommunities([]);
  });
  await page.getByText("Nenhuma comunidade disponível no momento.").waitFor();
  assert.equal(await next.isDisabled(), true);
  await page.evaluate(() =>
    window.setCommunities(
      Array.from({ length: 45 }, (_, i) => ({
        id: String(i),
        name: i === 0 ? "Saúde Mental em Geral" : `Comunidade ${i}`,
        slug: `comunidade-${i}`,
      })),
    ),
  );
  await choose("Saúde Mental em Geral");
  // Removal after selection must not confirm a stale community.
  await page.evaluate(() =>
    window.setCommunities([{ id: "b", name: "Nova comunidade", slug: "nova" }]),
  );
  await page.getByRole("button", { name: "Nova comunidade" }).waitFor();
  assert.equal(await next.isDisabled(), true);
  await page.evaluate(() =>
    window.setCommunities(
      Array.from({ length: 45 }, (_, i) => ({
        id: String(i),
        name: i === 0 ? "Saúde Mental em Geral" : `Comunidade ${i}`,
        slug: `comunidade-${i}`,
      })),
    ),
  );
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await page.getByRole("group", { name: "Temas de interesse" }).evaluate((el) => ({
      scroll: el.scrollHeight > el.clientHeight,
      overflow: getComputedStyle(el).overflowY,
      horizontal: el.scrollWidth <= el.clientWidth + 1,
    }));
    assert.equal(layout.scroll, true);
    assert.equal(layout.overflow, "auto");
    assert.equal(layout.horizontal, true);
    const bounds = await next.boundingBox();
    assert.ok(bounds.y + bounds.height <= 844);
    const out = path.join(root, "../out/content-preferences-preview");
    mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, `theme-component-${width}.png`) });
  }
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.results.length === 4);
  assert.deepEqual(errors, []);
});
