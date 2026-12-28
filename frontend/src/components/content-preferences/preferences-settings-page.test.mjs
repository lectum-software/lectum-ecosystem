import assert from "node:assert/strict";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("Chrome: preferences page edits, restores and isolates account/guest choices", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Set PLAYWRIGHT_MODULE");
  const require = createRequire(import.meta.url);
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const boundaries = {
    "@/components/privacy/measurement-boundary":
      "export const useMeasurementScope=()=> 'allowed-test-scope';",
    "@/api/req/community/feed-flow": `import{createFeedFlowController}from'./src/api/req/community/feed-flow-controller';import{currentLearningScope}from'./src/components/content-preferences/use-learning-generation';export const currentFeedOwner=currentLearningScope;export const createCommunityFeedFlowController=(stateId,context)=>createFeedFlowController({stateId,context,owner:currentFeedOwner,client:{request:async command=>{if(command.action==='start')window.feedStartIds.push(stateId);return{status:'exhausted',stateId,revision:0,videos:[]};}}});`,
    "@/api/req/community/feed-flow-transport": `export const sendFeedFlowRequest=async(path,body,signal,guard)=>{guard();window.resetCalls.push({path,body});window.resetPending=true;try{await new Promise(r=>setTimeout(r,window.delay));guard();return{status:window.resetFail?503:200,data:{accepted:!window.resetFail}};}finally{window.resetPending=false;}};`,
    "@/hooks/redux":
      "export const useAppSelector=fn=>fn({user:window.account?{id:window.account}:null});",
    "@/hooks/cookies/token": "export const getToken=()=>window.account;",
    "@/hooks/use-auth-token-presence":
      "export const useAuthTokenPresence=()=>Boolean(window.account);",
    "@/store":
      "export const store={getState:()=>({user:window.account?{id:window.account}:null})};",
    "@/templates/private": "export const PrivateTemplate=({children})=>children;",
    "@/api/callers/community": `import{useQuery}from'@tanstack/react-query';export const useFeedCommunityOptions=()=>useQuery({queryKey:['catalog'],queryFn:async()=>window.catalog});`,
    "@/api/callers/directory": `import{useQuery}from'@tanstack/react-query';export const useDirectoryPsychologist=id=>useQuery({queryKey:['public-profile',id],queryFn:async()=>{window.profiles.push(id);return{name:'Profissional '+id};}});`,
    "@/api/req/account/content-preferences": `export const readThemePreferences=async(_,guard)=>{guard();if(window.fail)throw Error('offline');return window.records[window.account].themes;};
      export const addThemeInterest=async()=>{throw Error('not used')};
      export const replaceThemePreferences=async(ids,guard)=>{guard();await new Promise(r=>setTimeout(r,window.delay));guard();if(window.failSave)throw Error('offline');window.records[window.account].themes={action:ids.length?'select':'skip',communityIds:ids};window.writes++;return window.records[window.account].themes;};`,
    "@/api/req/account/hidden-professionals": `export const readHiddenProfessionals=async(_,guard)=>{guard();return{professionalIds:window.records[window.account].professionals};};
      export const saveHiddenProfessional=async(input,guard)=>{guard();window.records[window.account].professionals=window.records[window.account].professionals.filter(id=>id!==input.professionalId);return input;};`,
    "@/api/req/account/hidden-themes": `export const readHiddenThemes=async(_,guard)=>{guard();return{communityIds:window.records[window.account].hiddenThemes};};
      export const saveHiddenTheme=async(input,guard)=>{guard();window.records[window.account].hiddenThemes=window.records[window.account].hiddenThemes.filter(id=>id!==input.communityId);return input;};`,
  };
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{Toaster}from'sonner';
    import{PreferencesSettingsPage}from'./src/components/content-preferences/preferences-settings-page';
    import{useAdaptiveCommunityFeed}from'./src/components/community/use-adaptive-community-feed';
    window.account='a';window.delay=0;window.fail=false;window.failSave=false;window.writes=0;window.profiles=[];
    window.resetCalls=[];window.resetFail=false;window.feedStartIds=[];
    window.catalog=[{id:'a',slug:'ansiedade',name:'Ansiedade'},{id:'b',slug:'relacionamentos',name:'Relacionamentos'},...Array.from({length:30},(_,i)=>({id:'theme-'+i,slug:'theme-'+i,name:'Comunidade '+i}))];
    window.records={a:{themes:{action:'select',communityIds:['a']},professionals:Array.from({length:12},(_,i)=>'p'+i),hiddenThemes:['b']},b:{themes:{action:'select',communityIds:['b']},professionals:[],hiddenThemes:[]}};
    const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
    function App(){const[owner,setOwner]=useState('a');useAdaptiveCommunityFeed(true);window.switchAccount=value=>{window.account=value;setOwner(value);};return <QueryClientProvider client={client}><PreferencesSettingsPage/><Toaster/><output className="sr-only">{owner}</output></QueryClientProvider>};
    createRoot(document.getElementById('root')).render(<App/>);`,
      resolveDir: root,
      loader: "tsx",
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    alias: { "@": path.join(root, "src") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    plugins: [
      {
        name: "controlled-api-and-session",
        setup(b) {
          b.onResolve({ filter: /^@\// }, (args) =>
            boundaries[args.path] ? { path: args.path, namespace: "boundary" } : undefined,
          );
          b.onLoad({ filter: /.*/, namespace: "boundary" }, (args) => ({
            contents: boundaries[args.path],
            resolveDir: root,
            loader: "js",
          }));
        },
      },
    ],
  });
  const staticRoot = path.join(root, ".next/static");
  const cssFiles = (await readdir(path.join(staticRoot, "css"))).filter((name) =>
    name.endsWith(".css"),
  );
  const css = (
    await Promise.all(cssFiles.map((name) => readFile(path.join(staticRoot, "css", name), "utf8")))
  ).join("\n");
  const font = css.match(/--font-manrope:([^;}]+)/)?.[1];
  assert.ok(font);
  const html = `<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1">${cssFiles.map((name) => `<link rel="stylesheet" href="/_next/static/css/${name}">`).join("")}<style>:root{--font-manrope:${font}}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text}</script></body></html>`;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/_next/static/")) {
      const file = path.resolve(
        staticRoot,
        decodeURIComponent(url.pathname.slice("/_next/static/".length)),
      );
      if (!file.startsWith(staticRoot + path.sep)) return void res.writeHead(403).end();
      try {
        res.setHeader("Content-Type", file.endsWith(".css") ? "text/css" : "font/woff2");
        res.end(await readFile(file));
      } catch {
        res.writeHead(404).end();
      }
      return;
    }
    res.setHeader("Content-Type", "text/html");
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(async () => {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  });
  const output = path.resolve(root, "../.tmp");
  await mkdir(output, { recursive: true });
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByText("Profissional p9", { exact: true }).waitFor();
    assert.equal((await page.evaluate(() => window.profiles)).length, 10);
    await page.evaluate(() => document.fonts.ready);
    assert.match(
      await page
        .getByRole("heading", { level: 1 })
        .evaluate((node) => getComputedStyle(node).fontFamily),
      /Manrope/i,
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    await page.screenshot({
      path: path.join(output, `task465-preferences-${width}.png`),
      fullPage: true,
    });
    const resetButton = page.getByRole("button", { name: "Limpar histórico", exact: true });
    await page.waitForFunction(() => window.feedStartIds.length === 1);
    await resetButton.click();
    const resetDialog = page.getByRole("dialog");
    await resetDialog.getByRole("button", { name: "Cancelar", exact: true }).click();
    assert.equal(await page.evaluate(() => window.resetCalls.length), 0);
    await resetButton.click();
    await page.evaluate(() => {
      window.resetFail = true;
    });
    await resetDialog.getByRole("button", { name: "Limpar histórico", exact: true }).click();
    await resetDialog.getByRole("alert").waitFor();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("lectum:learning-generation:u:a")),
      null,
    );
    assert.equal(await page.evaluate(() => window.feedStartIds.length), 1);
    await page.screenshot({ path: path.join(output, `task468-reset-${width}.png`) });
    await page.evaluate(() => {
      window.resetFail = false;
    });
    await resetDialog.getByRole("button", { name: "Limpar histórico", exact: true }).click();
    await resetDialog.waitFor({ state: "detached" });
    await page.waitForFunction(() => window.feedStartIds.length === 2);
    assert.equal(await page.evaluate(() => new Set(window.feedStartIds).size), 2);
    assert.ok(await page.evaluate(() => localStorage.getItem("lectum:learning-generation:u:a")));
    assert.deepEqual(await page.evaluate(() => window.records.a.themes.communityIds), ["a"]);
    assert.equal(await resetButton.evaluate((node) => node === document.activeElement), true);
    await page.getByRole("button", { name: "Mostrar mais", exact: true }).click();
    await page.getByText("Profissional p11", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Restaurar Profissional p0", exact: true }).click();
    await page.getByText("Profissional p0", { exact: true }).waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Restaurar Relacionamentos", exact: true }).click();
    await page.getByText("Nenhum tema ocultado.").waitFor();
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    assert.equal(
      await dialog
        .getByRole("group", { name: "Temas de interesse" })
        .evaluate((node) => node.scrollHeight > node.clientHeight),
      true,
    );
    await page.screenshot({ path: path.join(output, `task465-editor-${width}.png`) });
    await dialog.getByRole("button", { name: "Ansiedade", exact: true }).click();
    await page.evaluate(() => {
      window.failSave = true;
    });
    await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
    await dialog.getByRole("alert").waitFor();
    assert.deepEqual(await page.evaluate(() => window.records.a.themes.communityIds), ["a"]);
    await page.evaluate(() => {
      window.failSave = false;
    });
    await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
    await page.getByText("Nenhum tema selecionado.").waitFor();
    await dialog.waitFor({ state: "detached" });
    assert.equal(
      await page
        .getByRole("button", { name: "Editar", exact: true })
        .evaluate((node) => node === document.activeElement),
      true,
    );
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    await dialog.getByRole("button", { name: "Ansiedade", exact: true }).click();
    await page.evaluate(() => {
      window.delay = 250;
    });
    await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
    await page.evaluate(() => window.switchAccount("b"));
    await page.getByText("Relacionamentos", { exact: true }).waitFor();
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.records.b.themes.communityIds), ["b"]);
    await resetButton.click();
    await resetDialog.getByRole("button", { name: "Limpar histórico", exact: true }).click();
    await page.evaluate(() => window.switchAccount(null));
    await page.getByText("Nenhum tema selecionado.").waitFor();
    await page.waitForFunction(() => !window.resetPending);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("lectum:learning-generation:u:b")),
      null,
    );
    assert.equal(await resetButton.isDisabled(), true);
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    await dialog.getByRole("button", { name: "Ansiedade", exact: true }).click();
    await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("lectum:content-themes:v1:guest")).communityIds[0],
      ),
      "a",
    );
    assert.deepEqual(await page.evaluate(() => window.records.b.themes.communityIds), ["b"]);
    await page.evaluate(() => {
      window.delay = 0;
      localStorage.setItem("lectum:analytics:visitor-id", "visitor-existing");
      sessionStorage.setItem("lectum:analytics:session-id", "session-existing");
      window.dispatchEvent(new Event("lectum:analytics:session-ready"));
    });
    await resetButton.click();
    await resetDialog.getByRole("button", { name: "Limpar histórico", exact: true }).click();
    await resetDialog.waitFor({ state: "detached" });
    assert.ok(
      await page.evaluate(() =>
        localStorage.getItem("lectum:learning-generation:v:visitor-existing"),
      ),
    );
    assert.deepEqual(await page.evaluate(() => window.resetCalls.at(-1).body), {
      visitor_id: "visitor-existing",
      session_id: "session-existing",
    });
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("lectum:content-themes:v1:guest")).communityIds[0],
      ),
      "a",
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
});
