// Isolated browser regression: real views/CSS, test-only API boundaries, no provider traffic.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import tailwind from "@tailwindcss/postcss";

const require = createRequire(import.meta.url);
const buildRequire = createRequire(require.resolve("../../backend/node_modules/tsx/package.json"));
const boundaries = {
  "next/link": "export default function Link({children,...p}) {return <a {...p}>{children}</a>}",
  "next/navigation": "export const useRouter=()=>({replace:p=>window.destination=p});",
  "@/templates/private": "export const PrivateTemplate=({children})=><main>{children}</main>;",
  "@/hooks/redux":
    "export const useAppSelector=f=>f({user:window.fixture.user||{id:'fixture',role:'psicologo'}});",
  "@/api/req/auth": "export async function hidrate(){return window.fixture.user;}",
  "@/hooks/use-auth-token-presence": "export const useAuthTokenPresence=()=>true;",
  "@/api/callers/psychologist-billing": "export const usePsychologistBilling=()=>({});",
  "@/api/callers/psychologist-whatsapp-verification": `
    export const usePsychologistWhatsappVerification=({callbacks})=>({request:{isPending:false,
      mutate:({phone})=>{
        window.fixture.user.psychologist_profile.whatsapp=phone;
        callbacks.request.onSuccess({phone});
      }
    }});`,
  "@/api/callers/psychologist-billing/stripe": `
    import {useQuery} from '@tanstack/react-query';
    export const useStripeBillingConfig=()=>useQuery({queryKey:['psychologist_billing_stripe_config',false],queryFn:async()=>window.fixture.config,retry:false});`,
  "@/api/req/psychologist-billing": `
    export async function getPsychologistBillingCurrent(){
      if(window.fixture.billingFailure) throw Error('test unavailable');
      return window.fixture.current;
    }
    export async function savePsychologistBillingAddress(){throw Error('unexpected address save');}`,
  "@/api/req/psychologist-billing/stripe": `
    export async function cancelStripeReferralCheckout(id){
      window.cancellations=(window.cancellations||0)+1;
      window.cancelledId=id;
      if(window.fixture.fail) throw Error('test failure');
      window.fixture.config={...window.fixture.config,pending_operation:null};
      window.fixture.current={...window.fixture.current,referral_registration_pending:false};
      return {cancelled:true};
    }`,
  "@/api/req/psychologist-billing/referrals": `
    export async function getReferralDashboard(){return {enabled:true,eligible:false,summary:{available:0,pending:0,used:0},history:{items:[],total:0,page:1,total_pages:1}};}
    export async function getReferralHistory(){return {history:{items:[],total:0,page:1,total_pages:1}};}
    export async function issueReferralCode(){throw Error('unexpected issuance');}
  `,
};
const bundle = await buildRequire("esbuild").build({
  stdin: {
    contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {ProfessionalBillingSubscriptionView} from '@/app/app/professional/billing/subscription/logic';
      import {ReferralDashboardLogic} from '@/app/app/profissional/indicacoes/logic';
      import {ResumeReferral} from '@/app/app/professional/billing/components/resume-referral';
      import {SubscriptionCompletionLogic} from '@/app/app/professional/billing/completion/logic';
      import {WhatsappVerificationLogic} from '@/app/app/professional/whatsapp/verify/logic';
      const screen=new URLSearchParams(location.search).get('screen');
      const child=screen==='phone-save'?<WhatsappVerificationLogic/>:screen.startsWith('completion-')?<SubscriptionCompletionLogic/>:
        screen==='rules'?<ReferralDashboardLogic/>:screen==='resume'?<ResumeReferral/>:
        <ProfessionalBillingSubscriptionView isLoading={false} isError={false} subscription={null}/>;
      createRoot(document.getElementById('root')).render(
        <QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}>{child}</QueryClientProvider>);
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true,
  write: false,
  platform: "browser",
  format: "iife",
  outfile: "preview.js",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "test-boundaries",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) =>
          boundaries[args.path] ? { path: args.path, namespace: "boundary" } : undefined,
        );
        build.onLoad({ filter: /.*/, namespace: "boundary" }, (args) => ({
          contents: boundaries[args.path],
          loader: "tsx",
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const postcss = createRequire(import.meta.resolve("@tailwindcss/postcss"))("postcss");
const css = (
  await postcss([tailwind({ base: process.cwd() })]).process(
    readFileSync("src/app/globals.css", "utf8"),
    {
      from: path.resolve("src/app/globals.css"),
    },
  )
).css;
const out = path.resolve("../.tmp/referral-recovery-preview");
mkdirSync(out, { recursive: true });
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [390, 1280]) {
    for (const state of [
      "free",
      "pending",
      "rules",
      "courtesy",
      "resume",
      "failure",
      "completion-address",
      "completion-phone",
      "completion-registry",
      "completion-profile",
      "completion-active",
      "completion-failure",
      "phone-save",
    ]) {
      const pending = !["free", "rules", "courtesy"].includes(state);
      const fixture = {
        user: {
          id: "fixture",
          role: "psicologo",
          psychologist_profile: {
            whatsapp: ["completion-registry", "completion-profile", "completion-active"].includes(
              state,
            )
              ? "5511999999999"
              : null,
            crp_status: ["completion-profile", "completion-active"].includes(state)
              ? "aprovado"
              : "pendente",
          },
        },
        billingFailure: state === "completion-failure",
        fail: state === "failure",
        config: {
          referral_checkout_cancellation_available: true,
          pending_operation: pending
            ? {
                id: "pending-operation",
                kind: "checkout",
                state: "processing",
                referral_status: "pending_validation",
              }
            : null,
        },
        current: {
          current: ["courtesy", "completion-active"].includes(state)
            ? {
                status: "ativa",
                source: state === "courtesy" ? "admin_grant" : "stripe",
                plan: { slug: "profissional", active: true },
              }
            : null,
          referral_registration_pending: pending && state !== "completion-active",
          billing_address_complete:
            state.startsWith("completion-") && state !== "completion-address",
        },
      };
      const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><style>body{padding:16px;font-family:Arial,sans-serif}</style><div id="root"></div><script>window.fixture=${JSON.stringify(fixture)};</script><script>${bundle.outputFiles[0].text}</script></html>`;
      const page = await browser.newPage({ viewport: { width, height: 950 } });
      const errors = [];
      page.on("pageerror", (error) => {
        errors.push(error.message);
        console.error(error.message);
      });
      await page.route("https://recovery.test/**", (route) =>
        route.fulfill({ contentType: "text/html", body: html }),
      );
      const screen = state === "courtesy" ? "rules" : state;
      await page.goto(`https://recovery.test/?screen=${screen}`);
      if (state === "phone-save") {
        await page.getByPlaceholder("(00) 00000-0000").fill("11999999999");
        await page.getByRole("button", { name: "Salvar WhatsApp" }).click();
        await page.waitForFunction(
          () => window.destination === "/app/profissional/assinatura/concluir",
        );
      } else if (state.startsWith("completion-")) {
        if (state === "completion-failure") {
          await page.getByText("Não foi possível conferir seus dados").waitFor();
          assert.equal(await page.evaluate(() => window.destination), undefined);
        } else {
          const expected = {
            "completion-address": "/app/profissional/assinatura/endereco",
            "completion-phone": "/app/profissional/whatsapp/verificar",
            "completion-registry": "/app/profissional/cfp",
            "completion-profile": "/app/profissional/perfil/configurar",
            "completion-active": "/app/profissional/perfil/configurar",
          }[state];
          await page.waitForFunction((path) => window.destination === path, expected);
        }
      } else if (["rules", "courtesy"].includes(state)) {
        const message = page.getByText(
          state === "rules" ? "Você está no plano gratuito." : "Você está no período de cortesia.",
          { exact: false },
        );
        await message.waitFor();
        assert.match(await message.getAttribute("class"), /text-danger/);
      } else if (state === "resume") {
        await page.waitForFunction(() => window.destination?.includes("concluir"));
      } else {
        await page.getByRole("heading", { name: "Minha assinatura", exact: true }).waitFor();
        assert.equal(await page.getByText("Minhas Indicações", { exact: true }).count(), 0);
        if (pending) {
          await page.getByText("Cadastro de assinatura pendente", { exact: true }).waitFor();
          assert.equal(
            await page.getByRole("link", { name: "Continuar cadastro" }).getAttribute("href"),
            "/app/profissional/assinatura/concluir",
          );
          assert.equal(await page.getByRole("link", { name: "Fazer upgrade" }).count(), 0);
          assert.equal(await page.evaluate(() => window.cancellations || 0), 0);
          await page
            .getByRole("button", { name: "Encerrar cadastro de assinatura", exact: true })
            .click();
          assert.equal(await page.evaluate(() => window.cancellations || 0), 0);
          await page.screenshot({
            path: path.join(out, `${width}-cancel-confirm.png`),
            fullPage: true,
          });
          await page.getByRole("button", { name: "Confirmar encerramento", exact: true }).click();
          await page.waitForFunction(() => window.cancellations === 1);
          if (state === "failure")
            await page
              .getByRole("alert")
              .filter({ hasText: "Não foi possível encerrar." })
              .waitFor();
          else {
            await page
              .getByText("Cadastro de assinatura pendente", { exact: true })
              .waitFor({ state: "hidden" });
            await page.getByRole("link", { name: "Fazer upgrade" }).waitFor();
          }
        } else await page.getByRole("link", { name: "Fazer upgrade" }).waitFor();
      }
      assert.deepEqual(errors, []);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
      );
      await page.screenshot({ path: path.join(out, `${width}-${state}.png`), fullPage: true });
      if (width === 390 && state === "pending") writeFileSync(path.join(out, "index.html"), html);
      await page.close();
    }
  }
  console.log(
    "PASS: free, courtesy, cancellation, resume, address/phone/registry/profile routing and phone save at 390/1280.",
  );
} finally {
  await browser.close();
}
