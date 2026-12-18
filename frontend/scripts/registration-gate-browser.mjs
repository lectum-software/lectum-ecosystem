// Real PrivateTemplate and routing policy; isolated API boundaries, no provider calls.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const buildRequire = createRequire(require.resolve("../../backend/node_modules/tsx/package.json"));
const boundaries = {
  "@/app/app/community/[slug]/post/new/logic": "export const CreateCommunityPostLogic=()=>null;",
  "next/navigation": `export const usePathname=()=>location.pathname;
    export const useRouter=()=>({replace:p=>window.destination=p});`,
  "next/link": "export default function Link({children,...p}){return <a {...p}>{children}</a>}",
  "next/dynamic": "export default ()=>()=>null;",
  "@/api/callers/auth": "export const useAuth=()=>({hidrate:{data:window.fixture.user}});",
  "@/api/callers/notification": "export const useUnreadNotificationStatus=()=>({hasUnread:false});",
  "@/api/req/psychologist-billing": `export async function getPsychologistBillingCurrent(){
    window.billingCalls=(window.billingCalls||0)+1;
    await new Promise(r=>setTimeout(r,100));
    if(window.fixture.fail) throw Error('test unavailable');
    return window.fixture.billing;
  }`,
  "@/components/analytics/whatsapp-week-prompt": "export const WhatsappWeekPrompt=()=>null;",
  "@/components/auth/restricted-area-state": "export const RestrictedAreaState=()=>null;",
  "@/components/community/content-video-host":
    "export const ContentVideoHost=({children})=>children;",
  "@/components/community/follow-before-publish":
    "export const FollowBeforePublishDialog=()=>null;",
  "@/components/conversion/progressive-conversion-provider":
    "export const useProgressiveConversion=()=>({});",
  "@/components/legal/acceptance-request": "export const LegalAcceptanceRequest=()=>null;",
  "@/components/legal/policy": "export const canPromptLegalOnPath=()=>false;",
  "@/components/notifications/courtesy-expiry-banner":
    "export const CourtesyExpiryBanner=()=>null;",
  "@/components/notifications/use-verification-video":
    "export const useVerificationVideo=()=>({watched:true});",
  "@/components/ui/logo": "export const Logo=()=>null; export const LogoIcon=()=>null;",
  "@/components/ui/page-shell": "export const PageShell=({children})=><main>{children}</main>;",
  "@/hooks/cookies/signout": "export const useSignOut=()=>({out:()=>{}});",
  "@/hooks/notification": "export const NotificationManager=()=>null;",
  "@/hooks/redux":
    "export const useAppSelector=f=>f({user:window.fixture.user}); export const useAppDispatch=()=>()=>{};",
  "@/hooks/use-auth-token-presence": "export const useAuthTokenPresence=()=>true;",
  "@/hooks/use-pwa-bottom-recovery": "export const usePwaBottomRecovery=()=>{};",
  "@/store/modules/user/actions": "export const create=x=>x;",
  "@/utils/app-refresh": "export const requestLectumAppRefreshAfterReturningToTop=()=>{};",
  "@/utils/community-publish-tip": "export const markCommunityPublishTipSeen=()=>{};",
  "@/utils/navigation-history": "export const recordAppNavigationPoint=()=>{};",
};
const bundle = await buildRequire("esbuild").build({
  stdin: {
    contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import keys from '@/api/cache/keys';
      import {PrivateTemplate} from '@/templates/private';
      const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
      window.refreshBilling=()=>client.invalidateQueries({queryKey:keys.psychologistBilling.current()});
      function ProtectedContent(){React.useEffect(()=>{window.protectedMounts=(window.protectedMounts||0)+1},[]);return <button>Conteudo protegido</button>}
      client.setQueryData(keys.psychologistBilling.current(),{current:null});
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}>
        <PrivateTemplate showHeader={false}><ProtectedContent/></PrivateTemplate>
      </QueryClientProvider>);`,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  bundle: true,
  write: false,
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "boundaries",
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
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [390, 1280]) {
    for (const state of [
      "address",
      "phone",
      "registry",
      "profile-optional",
      "management",
      "error",
      "free",
    ]) {
      const fixture = {
        fail: state === "error",
        user: {
          id: "test",
          role: "psicologo",
          psychologist_profile: {
            whatsapp: ["registry", "profile-optional"].includes(state) ? "5511999999999" : null,
            crp_status: state === "profile-optional" ? "aprovado" : "pendente",
          },
        },
        billing: {
          current: null,
          referral_registration_pending: state !== "free",
          billing_address_complete: state !== "address",
        },
      };
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.route("https://gate.test/**", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><meta charset="utf-8"><div id="root"></div><script>window.fixture=${JSON.stringify(fixture)}</script><script>${bundle.outputFiles[0].text}</script>`,
        }),
      );
      await page.goto(
        `https://gate.test${state === "management" ? "/app/profissional/assinatura" : "/app/perfil"}`,
      );
      const content = page.getByRole("button", { name: "Conteudo protegido" });
      if (["address", "phone", "registry"].includes(state)) {
        const target = {
          address: "/app/profissional/assinatura/endereco",
          phone: "/app/profissional/whatsapp/verificar",
          registry: "/app/profissional/cfp",
        }[state];
        await page.waitForFunction((p) => window.destination === p, target);
        assert.equal(await content.count(), 0);
        assert.equal(await page.evaluate(() => window.protectedMounts || 0), 0);
      } else if (state === "error") {
        await page.getByText("Não foi possível conferir seu cadastro").waitFor();
        assert.equal(await content.count(), 0);
        assert.equal(await page.evaluate(() => window.destination), undefined);
      } else {
        await content.waitFor();
        assert.equal(await page.evaluate(() => window.destination), undefined);
        if (state === "profile-optional") {
          await page.evaluate(() => window.refreshBilling());
          assert.equal(await page.evaluate(() => window.protectedMounts), 1);
          assert.equal(await page.evaluate(() => window.billingCalls), 2);
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  }
  console.log(
    "PASS: registration gate blocks address/phone/registry, keeps management accessible, allows incomplete profile, handles stale cache/failure at 390/1280.",
  );
} finally {
  await browser.close();
}
