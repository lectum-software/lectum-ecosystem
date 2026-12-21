import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const source = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
test("all existing shared contact paths are gated before tracking", () => {
  const button = source("./psychologist-whatsapp-redirect-button.tsx");
  assert.ok(
    button.indexOf("await requestPricingNotice()") <
      button.indexOf("await tracking.mutateAsync(true)"),
  );
  assert.ok(button.includes("await tracking.mutateAsync(true)"));
  assert.ok(
    button.indexOf("requestWhatsAppAccess") < button.indexOf("await tracking.mutateAsync(true)"),
  );
  const contact = source("../../app/app/psychologist/[id]/contact/logic.tsx");
  assert.ok(
    contact.indexOf("await requestPricingNotice()") < contact.indexOf("contact.mutateAsync({"),
  );
  assert.match(
    source("../conversion/progressive-conversion-core.tsx"),
    /requestPricingNotice\(\)\.then/,
  );
  const conversion = source("../conversion/progressive-conversion-core.tsx");
  assert.ok(
    conversion.indexOf("if (!isAuthenticated || !sessionReady)") <
      conversion.indexOf('intent?.type !== "open_whatsapp"'),
  );
  assert.match(
    source("./whatsapp-pricing-modal.tsx"),
    /Publicar na Lectum é gratuito, já o acompanhamento psicológico é pago/,
  );
});

test("real pricing provider: responsive modal, cancellation, receipts, identity and navigation", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Chrome harness not configured");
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
  const fontCss = process.env.LECTUM_QA_FONT
    ? `@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,${readFileSync(process.env.LECTUM_QA_FONT).toString("base64")})}:root{--font-manrope:Manrope}`
    : "";
  const css = compiler.build(scanner.scan()) + fontCss;
  const bundle = await build({
    stdin: {
      contents: `import React,{useState} from 'react';import{createRoot}from'react-dom/client';
      import{WhatsAppPricingProvider,useWhatsAppPricingNotice}from'./src/components/psychologists/whatsapp-pricing-provider';
      import{PsychologistWhatsAppRedirectModal}from'./src/components/psychologists/psychologist-whatsapp-redirect-button';
      window.receipts={};window.calls=[];window.delay=0;window.fail=false;window.results=[];
      function Trigger(){const request=useWhatsAppPricingNotice();const[transition,setTransition]=useState(false);return <><button id="contact" onClick={async()=>{const allowed=await request();window.results.push(allowed);if(allowed&&window.testTransition)setTransition(true)}}>Contato</button><PsychologistWhatsAppRedirectModal isOpen={transition} manualFallbackVisible={true} onClose={()=>setTransition(false)} onManualOpen={()=>{}} psychologist={{id:'test',name:'Teste'}} redirectUrl="https://wa.me/5500000000000"/></>}
      function App(){const[user,setUser]=useState(null),[route,setRoute]=useState('/');window.setUser=setUser;window.setRoute=setRoute;return <WhatsAppPricingProvider userId={user} pathname={route} sessionReady={true}><Trigger/></WhatsAppPricingProvider>}
      createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);`,
      resolveDir: root,
      loader: "tsx",
    },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    jsx: "automatic",
    alias: { "@": path.join(root, "src") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    plugins: [
      {
        name: "test-api",
        setup(b) {
          b.onResolve({ filter: /^@\/api\/req\/account\/whatsapp-pricing$/ }, () => ({
            path: "api",
            namespace: "test-api",
          }));
          b.onLoad({ filter: /.*/, namespace: "test-api" }, () => ({
            contents: `export async function pricingNotice(ack=false){window.calls.push(ack);await new Promise(r=>setTimeout(r,window.delay));if(window.fail)throw Error('offline');if(ack)window.receipts.current=true;return {acknowledged:window.receipts.current===true}}`,
            loader: "js",
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.route("**/*", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text}</script></body></html>`,
    }),
  );
  await page.goto("http://pricing.test/");
  await page.setViewportSize({ width: 390, height: 844 });
  const click = () => page.locator("#contact").click();
  const visible = () => page.locator("dialog[open]").waitFor();
  const confirm = () =>
    page.getByRole("button", { name: "Entendi, continuar para o WhatsApp" }).click();
  const close = () => page.getByRole("button", { name: "Fechar aviso" }).click();
  await page.evaluate(() => {
    window.testTransition = true;
    document.body.style.minHeight = "3000px";
  });
  await click();
  await visible();
  await confirm();
  await page.locator("[data-psychologists-scroll-lock]").waitFor();
  assert.equal(
    await page
      .locator("[data-psychologists-scroll-lock]")
      .evaluate((el) => Boolean(el.closest("dialog:not([open])"))),
    false,
  );
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  await page.waitForFunction(() => !document.querySelector("[data-psychologists-scroll-lock]"));
  assert.equal(await page.evaluate(() => document.body.style.overflow), "");
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), "");
  await page.evaluate(() => window.scrollTo(0, 500));
  assert.ok(await page.evaluate(() => window.scrollY > 0));
  // A repeated contact bypasses pricing but must still recover on app-switch return.
  await click();
  await page.locator("[data-psychologists-scroll-lock]").waitFor();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.visibilityState;
  });
  await page.waitForFunction(() => !document.querySelector("[data-psychologists-scroll-lock]"));
  assert.equal(await page.evaluate(() => document.body.style.overflow), "");
  await click();
  await page.locator("[data-psychologists-scroll-lock]").waitFor();
  await page.getByRole("button", { name: "Voltar à Lectum" }).click();
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), "");
  await page.reload();
  await page.evaluate(() => localStorage.clear());
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await click();
    await visible();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.getByRole("heading", { name: "Sobre valores" }).count(), 1);
    const box = await page.locator("dialog section").boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width);
    if (process.env.LECTUM_QA_SCREENSHOTS)
      await page.screenshot({
        path: path.join(process.env.LECTUM_QA_SCREENSHOTS, `pricing-real-${width}.png`),
      });
    await close();
    assert.equal(await page.evaluate(() => Object.keys(localStorage).length), 0);
  }
  await click();
  await visible();
  await page.keyboard.press("Escape");
  await click();
  await visible();
  await page.locator("dialog").click({ position: { x: 2, y: 2 } });
  assert.equal(await page.evaluate(() => Object.keys(localStorage).length), 0);
  await click();
  await visible();
  await confirm();
  await page.waitForFunction(() => window.results.at(-1) === true);
  await click();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.reload();
  await click();
  await page.waitForFunction(() => window.results.at(-1) === true);
  await page.evaluate(() => window.setUser("account-a"));
  await click();
  await visible();
  assert.deepEqual(await page.evaluate(() => window.calls), [false]);
  await confirm();
  await page.waitForFunction(() => window.receipts.current === true);
  assert.deepEqual(await page.evaluate(() => window.calls), [false, true]);
  // An account with a server receipt on a different device does not see the notice.
  await page.evaluate(() => {
    window.setUser("account-b");
    localStorage.clear();
  });
  await click();
  await page.waitForFunction(() => window.results.at(-1) === true);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.evaluate(() => {
    window.setUser("account-c");
    window.receipts = {};
    window.fail = true;
  });
  await click();
  await visible();
  await confirm();
  await page.waitForFunction(
    () => localStorage.getItem("lectum:whatsapp-pricing:v1:user:account-c") === "true",
  );
  await page.evaluate(() => {
    window.fail = false;
    window.setUser("account-d");
    window.delay = 200;
  });
  await click();
  await page.evaluate(() => window.setRoute("/other"));
  await page.waitForTimeout(300);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.equal(await page.evaluate(() => window.results.at(-1)), false);
  await page.evaluate(() => {
    window.delay = 0;
    window.calls = [];
  });
  await click();
  await visible();
  await page.evaluate(() => document.querySelector("#contact").click());
  await close();
  assert.deepEqual(await page.evaluate(() => window.calls), [false]);
  await click();
  await visible();
  await page.evaluate(() => window.setUser("account-e"));
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  assert.equal(await page.evaluate(() => window.results.at(-1)), false);
  await page.evaluate(() => {
    window.fail = true;
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage blocked");
      },
    });
  });
  await click();
  await visible();
  await confirm();
  await page.waitForFunction(() => window.results.at(-1) === true);
  await click();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.deepEqual(errors, []);
});
