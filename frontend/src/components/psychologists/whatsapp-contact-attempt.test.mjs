import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("shared WhatsApp button confirms once and ignores stale contact responses", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Chrome harness not configured");
  const require = createRequire(import.meta.url);
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const boundaries = {
    "@/api/req/account/whatsapp-pricing":
      "export async function pricingNotice(){return {acknowledged:false}}",
    "@/api/callers/directory": `export function useDirectoryPsychologistContactClick(id,_,context){return {mutateAsync:confirmed=>new Promise((resolve,reject)=>{window.contacts.push({id,context,confirmed});window.requests.push({resolve,reject})})}}`,
    "@/api/callers/analytics":
      "export function useImportantActionTracking(){return {mutateAsync:async()=>{throw Error('unexpected analytics')}}}",
    "@/components/conversion/progressive-conversion-provider":
      "export function useProgressiveConversion(){return {requestWhatsAppAccess:()=>true}}",
    "@/components/privacy/internal-measurement":
      "export function hasInternalMeasurementConsent(){return false}",
  };
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';
        import{WhatsAppPricingProvider}from'./src/components/psychologists/whatsapp-pricing-provider';
        import{PsychologistWhatsAppRedirectButton}from'./src/components/psychologists/psychologist-whatsapp-redirect-button';
        window.contacts=[];window.requests=[];window.open=()=>{throw Error('unexpected external redirect')};
        function App(){const[id,setId]=useState('professional-a');window.setProfessional=setId;
          return <WhatsAppPricingProvider userId={null} pathname="/" sessionReady={true}>
            <PsychologistWhatsAppRedirectButton id="contact" psychologist={{id,name:'Teste',whatsappUrl:'https://wa.me/5500000000000'}} trackingContext={{distributionExposureId:'exposure-a',pageKind:'community'}}>Contato</PsychologistWhatsAppRedirectButton>
          </WhatsAppPricingProvider>}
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
        name: "controlled-contact-boundaries",
        setup(b) {
          b.onResolve({ filter: /^@\// }, ({ path: name }) =>
            name in boundaries ? { path: name, namespace: "contact-test" } : undefined,
          );
          b.onLoad({ filter: /.*/, namespace: "contact-test" }, ({ path: name }) => ({
            contents: boundaries[name],
            loader: "js",
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (r) =>
    new URL(r.request().url()).hostname === "contact.test"
      ? r.fulfill({
          contentType: "text/html",
          body: `<!doctype html><div id="root"></div><script>${bundle.outputFiles[0].text}</script>`,
        })
      : r.abort(),
  );
  await page.goto("http://contact.test/");
  const click = () => page.locator("#contact").evaluate((el) => el.click());
  const count = () => page.evaluate(() => window.contacts.length);
  const returnToApp = async () => {
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await page.waitForFunction(() => !document.querySelector("[data-psychologists-scroll-lock]"));
  };
  await click();
  await page.getByRole("button", { name: "Fechar aviso" }).click();
  assert.equal(await count(), 0);
  await click();
  await page.getByRole("button", { name: "Entendi, continuar para o WhatsApp" }).click();
  await page.waitForFunction(() => window.contacts.length === 1);
  await click();
  await click();
  assert.equal(await count(), 1);
  assert.deepEqual(await page.evaluate(() => window.contacts[0]), {
    id: "professional-a",
    confirmed: true,
    context: { exposureId: "exposure-a", fromProfile: false },
  });
  await returnToApp();
  await page.evaluate(() =>
    window.requests[0].resolve({ whatsapp_url: "https://wa.me/5500000000000" }),
  );
  await page.waitForTimeout(1000);
  assert.equal(page.url(), "http://contact.test/");
  await click();
  await page.waitForFunction(() => window.contacts.length === 2);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.evaluate(() => window.requests[1].reject(new Error("offline")));
  await page.waitForFunction(() => !document.querySelector("[data-psychologists-scroll-lock]"));
  await click();
  await page.waitForFunction(() => window.contacts.length === 3);
  await page.evaluate(() => window.setProfessional("professional-b"));
  await page.waitForFunction(() => !document.querySelector("[data-psychologists-scroll-lock]"));
  await page.evaluate(() =>
    window.requests[2].resolve({ whatsapp_url: "https://wa.me/5500000000000" }),
  );
  await returnToApp();
  await click();
  await page.waitForFunction(() => window.contacts.length === 4);
  assert.equal(await page.evaluate(() => window.contacts[3].id), "professional-b");
  await returnToApp();
  await page.evaluate(() =>
    window.requests[3].resolve({ whatsapp_url: "https://wa.me/5500000000000" }),
  );
  await page.waitForTimeout(1000);
  assert.equal(page.url(), "http://contact.test/");
  assert.deepEqual(errors, []);
});
