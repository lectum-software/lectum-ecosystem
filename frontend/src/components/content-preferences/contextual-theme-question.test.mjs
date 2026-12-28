import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("Home theme question: real hook, visibility, preferences, arbitration and responsive card", async (t) => {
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
  const boundaries = {
    "@/api/req/account/hidden-themes": `export const readHiddenThemes=async(_,guard)=>{guard();window.hiddenReads++;await new Promise(r=>setTimeout(r,Number(new URLSearchParams(location.search).get('hiddenDelay'))||0));guard();if(new URLSearchParams(location.search).has('hiddenError'))throw Error('private hidden error');return{communityIds:new URLSearchParams(location.search).has('hidden')?['theme']:[]};};`,
    "@/api/req/community/feed-flow": "export const currentFeedOwner=()=>window.owner;",
    "@/hooks/cookies/token": "export const getToken=()=>window.account;",
    "@/hooks/redux":
      "export const useAppSelector=fn=>fn({user:window.account?{id:window.account}:null});",
    "@/hooks/use-auth-token-presence":
      "export const useAuthTokenPresence=()=>Boolean(window.account);",
    "@/store":
      "export const store={getState:()=>({user:window.account?{id:window.account}:null})};",
    "@/api/req/account/content-preferences": `export const readThemePreferences=async(_,guard)=>{guard();return window.saved;};
      export const addThemeInterest=async(id,guard)=>{guard();window.calls.push(id);await new Promise(r=>setTimeout(r,window.delay));guard();if(window.fail)throw Error('private error');
      window.saved={action:'select',communityIds:[...new Set([...window.saved.communityIds,id])]};return window.saved;};`,
  };
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';
        import{QueryClient,QueryClientProvider}from'@tanstack/react-query';
        import{useHomeThemeQuestion}from'./src/components/content-preferences/use-home-theme-question';
        import{ContextualThemeQuestion}from'./src/components/content-preferences/contextual-theme-question';
        import{updateGuestContentExclusion}from'./src/components/content-preferences/guest-content-exclusions';
        window.hideGuestTheme=()=>updateGuestContentExclusion('theme','theme',true,()=>{if(window.account)throw Error('changed');});
        import{ActionableCoachMark}from'./src/components/onboarding/actionable-coach-mark';
        import{canShowNavigationPrompt}from'./src/components/onboarding/navigation-prompt-timing';
        window.owner='session-'+(new URLSearchParams(location.search).get('session')||'one');
        window.account=new URLSearchParams(location.search).get('account');
        window.saved={action:'select',communityIds:['earlier']};window.calls=[];window.delay=0;window.fail=false;window.hiddenReads=0;
        const client=new QueryClient();window.hideTheme=()=>client.setQueryData(['content_hidden_themes',window.account],{communityIds:['theme']});
        window.guard=canShowNavigationPrompt;
        const videos=Array.from({length:24},(_,i)=>({exposureId:'video-'+i,batchNumber:Math.floor(i/5)+1,post:{community:{id:'theme',name:'Relacionamentos e convivência familiar'}}}));
        function App(){const[enabled,setEnabled]=useState(true),[coach,setCoach]=useState(false);window.disable=()=>setEnabled(false);window.setCoach=setCoach;
          const value=useHomeThemeQuestion({enabled,videos,carouselPositions:[4,16]});
          window.question=value.question?.afterContentId;
          return <main ref={value.containerRef} style={{maxWidth:640,margin:'auto',padding:16}}>
            <button id="coach-target" style={{position:'fixed',top:16,right:16}}>Publicar</button>
            {coach&&<ActionableCoachMark targetSelector="#coach-target" title="Dica existente" onDismiss={()=>setCoach(false)}>Conteudo da dica</ActionableCoachMark>}
            {videos.map((video,i)=><React.Fragment key={video.exposureId}>
              <article data-theme-feed-position={i+1} style={{height:500,background:'white',marginBottom:16}}>Conteúdo {i+1}</article>
              {value.question?.afterContentId===video.exposureId&&<ContextualThemeQuestion key={value.question.key} {...value.question}/>}
            </React.Fragment>)}
          </main>;
        }
        createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><App/></QueryClientProvider>);`,
      loader: "tsx",
      resolveDir: root,
    },
    plugins: [
      {
        name: "controlled-account-boundaries",
        setup(builder) {
          builder.onResolve({ filter: /^@\// }, (args) =>
            boundaries[args.path] ? { path: args.path, namespace: "boundary" } : undefined,
          );
          builder.onLoad({ filter: /.*/, namespace: "boundary" }, (args) => ({
            contents: boundaries[args.path],
            loader: "js",
          }));
        },
      },
    ],
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    alias: { "@": path.join(root, "src") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  });
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text}</script></body></html>`;
  const server = createServer((_, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const card = page.locator("[data-contextual-theme-question]");
  const consumed = () =>
    page.evaluate(
      () =>
        Object.keys(sessionStorage).filter((key) => key.startsWith("lectum:theme-question:"))
          .length,
    );
  await page.goto(url);
  await card.waitFor({ state: "attached" });
  assert.equal(await page.evaluate(() => window.question), "video-10");
  assert.equal(await consumed(), 0);
  assert.equal(await page.evaluate(() => window.guard()), false);
  await page.evaluate(() => window.setCoach(true));
  await page.waitForTimeout(200);
  assert.equal(await page.locator("[data-actionable-coach-mark]").count(), 0);
  await page.evaluate(() => window.setCoach(false));
  await card.scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    document.querySelector('[data-contextual-theme-question="visible"]'),
  );
  assert.equal(await consumed(), 1);
  assert.equal(await page.evaluate(() => window.guard()), false);
  await page.getByRole("button", { name: "Tenho interesse" }).click();
  await page.getByRole("status").waitFor();
  assert.deepEqual(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("lectum:content-themes:v1:guest")).communityIds,
    ),
    ["theme"],
  );
  assert.equal(await page.locator("article").count(), 24);
  await page.reload();
  await page.waitForFunction(() => typeof window.disable === "function");
  assert.equal(await card.count(), 0);

  await page.goto(`${url}?session=two&account=account-a`);
  await card.waitFor({ state: "attached" });
  await card.scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Tenho interesse" }).waitFor();
  await page.evaluate(() => {
    window.fail = true;
  });
  await page.getByRole("button", { name: "Tenho interesse" }).click();
  await page.getByRole("alert").waitFor();
  assert.equal(await page.getByText("private error", { exact: true }).count(), 0);
  await page.evaluate(() => {
    window.fail = false;
    window.delay = 300;
  });
  await page.getByRole("button", { name: "Tenho interesse" }).click();
  assert.equal(await page.getByRole("button", { name: "Salvando..." }).isDisabled(), true);
  await page.getByRole("status").waitFor();
  assert.deepEqual(await page.evaluate(() => window.saved.communityIds), ["earlier", "theme"]);
  assert.deepEqual(await page.evaluate(() => window.calls), ["theme", "theme"]);

  await page.goto(`${url}?session=three&account=account-a`);
  await card.waitFor({ state: "attached" });
  await page.evaluate(() => {
    const modal = document.createElement("dialog");
    modal.id = "test-modal";
    modal.textContent = "Modal existente";
    document.body.append(modal);
    modal.showModal();
  });
  await card.scrollIntoViewIfNeeded();
  assert.equal(await consumed(), 2);
  await page.evaluate(() => document.getElementById("test-modal").remove());
  await page.waitForFunction(() =>
    document.querySelector('[data-contextual-theme-question="visible"]'),
  );
  assert.equal(await consumed(), 3);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await card.scrollIntoViewIfNeeded();
    assert.equal(await card.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);
    const out = path.join(root, "../.tmp/task455-question-visual");
    mkdirSync(out, { recursive: true });
    await card.screenshot({ path: path.join(out, `question-${width}.png`) });
  }
  await page.getByRole("button", { name: "Agora não" }).click();
  await page.getByText("Tudo bem. Continue explorando.").waitFor();
  assert.deepEqual(await page.evaluate(() => window.saved.communityIds), ["earlier"]);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await page.locator('[data-theme-feed-position="24"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.guard());
  await page.evaluate(() => window.setCoach(true));
  await page.locator("[data-actionable-coach-mark]").waitFor();
  await page.waitForTimeout(250);
  assert.equal(await page.locator("[data-actionable-coach-mark]").count(), 1);
  await page.getByRole("button", { name: "Fechar dica" }).click();
  await page.evaluate(() => window.disable());
  await page.waitForFunction(() => !document.querySelector("[data-contextual-theme-question]"));
  assert.equal(await page.evaluate(() => window.guard()), true);
  await page.goto(`${url}?session=four&account=account-a`);
  await card.waitFor({ state: "attached" });
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    window.delay = 300;
  });
  await page.getByRole("button", { name: "Tenho interesse" }).click();
  await page.evaluate(() => {
    window.account = "account-b";
    window.owner = "changed-owner";
    window.disable();
  });
  await page.waitForFunction(() => !document.querySelector("[data-contextual-theme-question]"));
  await page.waitForTimeout(400);
  assert.deepEqual(await page.evaluate(() => window.saved.communityIds), ["earlier"]);
  await page.goto(`${url}?session=hidden&account=account-a&hidden=1`);
  await page.waitForFunction(() => window.hiddenReads === 1);
  await page.waitForTimeout(100);
  assert.equal(await card.count(), 0);
  assert.equal(await page.locator("article").count(), 24);
  await page.goto(`${url}?session=hidden-error&account=account-a&hiddenError=1`);
  await page.waitForFunction(() => window.hiddenReads === 1);
  await page.waitForTimeout(100);
  assert.equal(await card.count(), 0);
  assert.equal(await page.getByText("private hidden error", { exact: true }).count(), 0);
  await page.goto(`${url}?session=hidden-later&account=account-a&hiddenDelay=600`);
  await page.waitForFunction(() => window.hiddenReads === 1);
  assert.equal(await card.count(), 0);
  await card.waitFor({ state: "attached" });
  await card.scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Tenho interesse" }).waitFor();
  await page.evaluate(() => window.hideTheme());
  await page.waitForFunction(() => !document.querySelector("[data-contextual-theme-question]"));
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${url}?session=guest-hidden`);
  await card.waitFor({ state: "attached" });
  await page.evaluate(() => window.hideGuestTheme());
  await page.waitForFunction(() => !document.querySelector("[data-contextual-theme-question]"));
  assert.equal(await page.evaluate(() => window.hiddenReads), 0);
  await page.reload();
  await page.waitForTimeout(150);
  assert.equal(await card.count(), 0);
  assert.deepEqual(errors, []);
});
