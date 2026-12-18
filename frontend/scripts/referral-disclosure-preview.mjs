// Isolated UI harness: real payment form and CSS, no Stripe requests or charges.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import tailwind from "@tailwindcss/postcss";
import ts from "typescript";

const require = createRequire(import.meta.url);
const domRequire = createRequire(require.resolve("react-dom/client"));
const production = (name, file, resolver = require) =>
  readFileSync(path.join(path.dirname(resolver.resolve(name)), "cjs", file), "utf8");
const modules = {
  react: production("react", "react.production.js"),
  "react/jsx-runtime": production("react", "react-jsx-runtime.production.js"),
  "react-dom/client": production("react-dom", "react-dom-client.production.js"),
  "react-dom": production("react-dom", "react-dom.production.js"),
  scheduler: production("scheduler", "scheduler.production.js", domRequire),
  "lucide-react": readFileSync(require.resolve("lucide-react"), "utf8"),
  "next/link":
    "module.exports = ({children,...props}) => require('react').createElement('a',props,children);",
  "@stripe/stripe-js/pure": "exports.loadStripe = () => Promise.resolve({});",
  "@stripe/react-stripe-js": `
    const R = require('react');
    exports.Elements = ({children}) => children;
    exports.useStripe = () => ({});
    exports.useElements = () => ({submit: async () => ({})});
    exports.PaymentElement = ({onReady}) => {
      R.useEffect(() => {window.cardMounts = (window.cardMounts || 0) + 1; onReady();}, []);
      return R.createElement('div', {'data-card-fixture':true},
        R.createElement('label', null, 'Numero do cartao', R.createElement('input', {className:'border rounded-xl h-12 w-full px-3',placeholder:'Campos Stripe simulados neste teste'})));
    };`,
  "./use-referral-consent": `
    const R = require('react');
    exports.useReferralConsent = () => {
      const [values,setValues] = R.useState({code:'',accepted:false});
      const [error,setError] = R.useState('');
      const control = {values,error,set: (key,value) => setValues(v => ({...v,[key]:value,...(key==='code'?{accepted:false}:{})}))};
      return {hook:{control,formState:{errors:{accepted:error||undefined}},watch:key=>values[key],setFocus:key=>document.querySelector('[name="'+key+'"]').focus(),trigger:async key=>{
        const valid=key==='code' || values.accepted;
        setError(valid?'':'Aceite as regras para continuar.'); return valid;
      },setError:(_,e)=>setError(e.message)}};
    };`,
  "@/components/controllers": `
    const R = require('react');
    exports.InputController = ({control,name,label,disabled,id}) => R.createElement('div', null, label,
      R.createElement('input',{className:'border rounded-xl h-12 w-full px-3',id,name,disabled,value:control.values[name],onChange:e=>control.set(name,e.target.value)}));
    exports.CheckboxController = ({control,name,checkboxLabel,disabled}) => R.createElement('label', null,
      R.createElement('input',{type:'checkbox',name,disabled,checked:control.values[name],onChange:e=>control.set(name,e.target.checked)}),checkboxLabel,
      control.error && R.createElement('p',{role:'alert'},control.error));`,
  "./use-stripe-operation":
    "exports.useStripeOperation = () => {const [operation,setOperation] = require('react').useState(null); window.setPendingOperation=setOperation; return {operation,busy:false,begin:async value=>{window.submitted=value; return null;}};};",
  "@/utils/stripe-billing": `exports.isStripePublishableKey = () => true;
    exports.isStripeBillingQuoteValid = () => true;
    exports.isStripeReferralOnboardingPending = operation => operation?.kind === 'checkout' && operation.state === 'processing' && operation.referral_status === 'pending_validation';
    exports.canRetryStripeBillingOperation = () => false;`,
  "@/components/ui/inline-alert":
    "exports.InlineAlert = ({children}) => require('react').createElement('p',null,children);",
  "@/components/ui/loading-state":
    "exports.LoadingState = ({label}) => require('react').createElement('p',null,label);",
  "@/registry/new-york-v4/ui/button":
    "exports.Button = ({children,...props}) => require('react').createElement('button',props,children);",
  "@/lib/utils": "exports.cn = (...values) => values.filter(Boolean).join(' ');",
  "@/hooks/use-modal-media-suspension": "exports.useModalMediaSuspension = () => {};",
  "@/api/req/psychologist-billing/referrals": `
    exports.checkReferralCode = async (code, signal) => {
      window.codeChecks = (window.codeChecks || 0) + 1;
      await new Promise(resolve => setTimeout(resolve, code === 'SLOWAB23' ? 900 : 50));
      if (code === 'ERRORAB23' && !window.retrySucceeds) throw new Error('fixture offline');
      return {available: code !== 'NOPEAB23'};
    };`,
};
const buildRequire = createRequire(require.resolve("../../backend/node_modules/tsx/package.json"));
modules.zod = buildRequire("esbuild").buildSync({
  entryPoints: [require.resolve("zod")],
  bundle: true,
  platform: "browser",
  format: "cjs",
  write: false,
}).outputFiles[0].text;
for (const [name, file] of Object.entries({
  "@/components/billing/referral-rules-modal": "components/billing/referral-rules-modal.tsx",
  "./referral-rules-content": "components/billing/referral-rules-content.tsx",
  "@/components/ui/modal": "components/ui/modal.tsx",
  "@/hooks/use-modal-scroll-lock": "hooks/use-modal-scroll-lock.ts",
  "./use-referral-availability":
    "app/app/professional/billing/components/use-referral-availability.ts",
  "@/utils/referral-code": "utils/referral-code.ts",
})) {
  modules[name] = ts.transpileModule(readFileSync(`src/${file}`, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
}
modules.form = ts.transpileModule(
  readFileSync("src/app/app/professional/billing/components/stripe-payment-form.tsx", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  },
).outputText;
const factories = Object.entries(modules)
  .map(([name, code]) => `${JSON.stringify(name)}:function(require,module,exports){\n${code}\n}`)
  .join(",");
const script = `const factories={${factories}},cache={};
  function require(name){if(cache[name])return cache[name].exports;const m=cache[name]={exports:{}};factories[name](require,m,m.exports);return m.exports;}
  const R=require('react');
  const config={publishable_key:'fixture',quote:{intent:'subscribe'},referral:{enabled:true,identity_ready:false,terms_version:'fixture'}};
  require('react-dom/client').createRoot(document.getElementById('root')).render(R.createElement(require('form').StripePaymentForm,{config,kind:'checkout',onComplete:async()=>true,cardHeader:R.createElement('h2',{className:'text-xl font-semibold'},'Dados do cartao')}));`;
const postcss = createRequire(import.meta.resolve("@tailwindcss/postcss"))("postcss");
const css = (
  await postcss([tailwind({ base: process.cwd() })]).process(
    readFileSync("src/app/globals.css", "utf8"),
    { from: path.resolve("src/app/globals.css") },
  )
).css;
const document = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><style>body{margin:0;padding:16px;font-family:Arial,sans-serif}main{max-width:600px;margin:auto}button[type=submit]{background:#2589cf;color:white;border-radius:12px}</style><main id="root"></main><script>${script}</script></html>`;
const out = path.resolve("../.tmp/referral-disclosure-preview");
mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, "index.html"), document);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("https://checkout.test/**", (route) =>
      route.fulfill({ contentType: "text/html", body: document }),
    );
    await page.goto("https://checkout.test");
    const details = page.locator("details");
    const summary = page.locator("summary");
    const code = page.locator('input[name="code"]');
    await page.locator("[data-card-fixture]").waitFor();
    assert.equal(await details.evaluate((el) => el.open), false);
    assert.equal(await code.isVisible(), false);
    assert.equal(await page.locator('input[name="accepted"]').isChecked(), false);
    assert.equal(await details.locator('input[type="checkbox"]').count(), 0);
    assert.equal(await page.locator('input[type="checkbox"]').count(), 1);
    assert.ok((await details.boundingBox()).y < (await page.locator("h2").boundingBox()).y);
    await page.screenshot({ path: path.join(out, `${width}-collapsed.png`) });
    await summary.locator("svg").click();
    assert.equal(await details.locator('[role="status"]').isVisible(), false);
    await page.screenshot({ path: path.join(out, `${width}-empty.png`) });
    await code.fill("TULIOAB23");
    await page.getByText("Código disponível para 30 dias grátis.", { exact: true }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Cadastrar cartão", exact: true }).count(),
      1,
    );
    await page.locator('input[name="accepted"]').check();
    assert.equal(await page.getByText("Completar CPF e CRP no cadastro").count(), 0);
    await page.getByRole("button", { name: "Cadastrar cartão", exact: true }).click();
    await page.waitForFunction(() => window.submitted?.code === "TULIOAB23");
    await page.evaluate(() => {
      delete window.submitted;
    });
    await summary.click();
    await summary.focus();
    await page.keyboard.press("Enter");
    assert.equal(await code.inputValue(), "TULIOAB23");
    assert.equal(await page.locator('input[name="accepted"]').isChecked(), true);
    await page.screenshot({ path: path.join(out, `${width}-expanded.png`) });
    await page.locator('input[name="accepted"]').uncheck();
    const rulesLink = page.getByRole("link", { name: "regras do programa", exact: true });
    await page.locator("[data-card-fixture] input").fill("4242");
    const beforeUrl = page.url();
    await rulesLink.click();
    await page.getByRole("dialog").waitFor();
    assert.equal(page.url(), beforeUrl);
    assert.equal(page.context().pages().length, 1);
    assert.equal(await page.locator('input[name="accepted"]').isChecked(), false);
    await page.screenshot({ path: path.join(out, `${width}-rules.png`) });
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await rulesLink.evaluate((el) => document.activeElement === el), true);
    assert.equal(await code.inputValue(), "TULIOAB23");
    assert.equal(await page.locator("[data-card-fixture] input").inputValue(), "4242");
    await rulesLink.click();
    await page.getByRole("button", { name: "Fechar regras" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await code.fill("NOPEAB23");
    await page.getByText("Código indisponível.", { exact: false }).waitFor();
    await page.screenshot({ path: path.join(out, `${width}-unavailable.png`) });
    await code.fill("ERRORAB23");
    await page.getByRole("button", { name: "Tentar novamente" }).waitFor();
    assert.equal(await page.getByText("Código indisponível.", { exact: false }).count(), 0);
    await page.evaluate(() => {
      window.retrySucceeds = true;
    });
    await page.getByRole("button", { name: "Tentar novamente" }).click();
    await page.getByText("Código disponível para 30 dias grátis.", { exact: true }).waitFor();
    const checks = await page.evaluate(() => window.codeChecks);
    await code.fill("SLOWAB23");
    await page.waitForFunction((count) => window.codeChecks > count, checks);
    await code.fill("NOPEAB23");
    await page.getByText("Código indisponível.", { exact: false }).waitFor();
    await page.waitForTimeout(1000);
    assert.equal(
      await page.getByText("Código disponível para 30 dias grátis.", { exact: true }).count(),
      0,
    );
    await code.fill("BAD");
    await page.getByText("Código indisponível.", { exact: false }).waitFor();
    await summary.click();
    await page.getByRole("button", { name: "Cadastrar cartão" }).click();
    await page.getByRole("alert").waitFor();
    assert.equal(await page.evaluate(() => window.submitted), undefined);
    assert.equal(await details.evaluate((el) => el.open), false);
    assert.equal(await page.evaluate(() => document.activeElement.name), "accepted");
    await summary.click();
    await code.fill("");
    await summary.click();
    assert.equal(await page.locator('input[name="accepted"]').isChecked(), false);
    await page.getByRole("button", { name: "Confirmar assinatura" }).click();
    assert.equal(await page.evaluate(() => window.submitted), undefined);
    await page.locator('input[name="accepted"]').check();
    await page.getByRole("button", { name: "Confirmar assinatura" }).click();
    await page.waitForFunction(() => window.submitted === null);
    assert.equal(await page.evaluate(() => window.cardMounts), 1);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    assert.deepEqual(errors, []);
    await page.evaluate(() =>
      window.setPendingOperation({
        kind: "checkout",
        state: "processing",
        referral_status: "pending_validation",
      }),
    );
    await page.getByText("Continuando seu cadastro", { exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Verificar status" }).count(), 0);
    assert.equal(
      await page.getByRole("link", { name: "Concluir endereço de cobrança" }).count(),
      0,
    );
    assert.equal(
      await page.getByRole("link", { name: "Validar registro profissional" }).count(),
      0,
    );
    await page.screenshot({ path: path.join(out, `${width}-continuing.png`) });
    await page.close();
    console.log(
      `PASS ${width}px: final consent, modal/escape/focus, no navigation, persistence, validation with/without code, stable card mount, no overflow`,
    );
  }
} finally {
  await browser.close();
}
