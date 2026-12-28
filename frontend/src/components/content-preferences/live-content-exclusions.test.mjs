import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("live exclusions: actual hook isolates guest/account state and updates cached recommendations", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE)
    return t.skip("Set PLAYWRIGHT_MODULE for Chrome verification");
  const require = createRequire(import.meta.url);
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const boundaries = {
    "@/hooks/redux":
      "export const useAppSelector=fn=>fn({user:window.account?{id:window.account}:null});",
    "@/hooks/use-auth-token-presence":
      "export const useAuthTokenPresence=()=>Boolean(window.account);",
    "@/store":
      "export const store={getState:()=>({user:window.account?{id:window.account}:null})};",
    "@/api/req/account/hidden-professionals": `export const readHiddenProfessionals=async(_,guard)=>{
      guard();const account=window.account;window.reads.push(account);
      await new Promise(r=>setTimeout(r,window.delay));guard();
      if(window.fail)throw Error('offline');
      return {professionalIds:['p-'+account]};
    };export const saveHiddenProfessional=()=>{throw Error('unexpected write');};`,
    "@/api/req/account/hidden-themes": `export const readHiddenThemes=async(_,guard)=>{
      guard();return {communityIds:['t-'+window.account]};
    };export const saveHiddenTheme=()=>{throw Error('unexpected write');};`,
  };
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';
        import{QueryClient,QueryClientProvider,QueryObserver}from'@tanstack/react-query';
        import{useContentExclusions}from'./src/components/content-preferences/use-content-exclusions';
        import{filterContentPosts}from'./src/components/content-preferences/content-exclusion-filter';
        import{updateGuestContentExclusion,GUEST_EXCLUSIONS_CHANGED}from'./src/components/content-preferences/guest-content-exclusions';
        window.account=null;window.delay=0;window.fail=false;window.reads=[];window.refreshes=0;
        const client=new QueryClient({defaultOptions:{queries:{retry:false}}});window.client=client;
        new QueryObserver(client,{queryKey:['community','feed',{}],queryFn:async()=>++window.refreshes}).subscribe(()=>{});
        window.hide=()=>updateGuestContentExclusion('professional','p-guest',true,()=>{if(window.account)throw Error('changed');});
        window.restore=()=>updateGuestContentExclusion('professional','p-guest',false,()=>{if(window.account)throw Error('changed');});
        const posts=['guest','a','b'].map(id=>({id,author:{id:'p-'+id},community:{id:'theme'},highlighted_professional_reply:null}));
        function App(){const[revision,setRevision]=useState(0),[enabled,setEnabled]=useState(true);
          window.switchAccount=(account)=>{window.account=account;setRevision(v=>v+1);};
          window.enable=setEnabled;
          const value=useContentExclusions(enabled);
          return <main data-revision={revision}><output id="ids">{JSON.stringify(value)}</output>
            <output id="posts">{filterContentPosts(posts,value,true).map(p=>p.id).join(',')}</output>
          </main>;
        }
        createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><App/></QueryClientProvider>);`,
      loader: "tsx",
      resolveDir: root,
    },
    plugins: [
      {
        name: "controlled-identity-api-boundaries",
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
  const html = `<!doctype html><html><body><div id="root"></div><script>${bundle.outputFiles[0].text}</script></body></html>`;
  const server = createServer((_, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => Boolean(window.hide));
  await page.evaluate(() => window.hide());
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "a,b");
  assert.deepEqual(await page.evaluate(() => window.reads), []);
  await page.waitForFunction(() => window.refreshes >= 2);
  await page.evaluate(() => window.switchAccount("a"));
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "guest,b");
  assert.deepEqual(JSON.parse(await page.locator("#ids").textContent()), {
    professionalIds: ["p-a"],
    communityIds: ["t-a"],
  });
  await page.evaluate(() => {
    window.client.setQueryData(["content_hidden_professionals", "a"], {
      professionalIds: ["p-a", "p-b"],
    });
  });
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "guest");
  await page.evaluate(() => window.switchAccount("b"));
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "guest,a");
  await page.evaluate(() => window.switchAccount(null));
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "a,b");
  await page.evaluate(() => window.restore());
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "guest,a,b");
  await page.evaluate(() => {
    window.delay = 300;
    window.switchAccount("slow");
  });
  await page.waitForFunction(() => window.reads.includes("slow"));
  await page.evaluate(() => window.switchAccount("b"));
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "guest,a");
  await page.waitForTimeout(400);
  assert.deepEqual(JSON.parse(await page.locator("#ids").textContent()), {
    professionalIds: ["p-b"],
    communityIds: ["t-b"],
  });
  await page.evaluate(() => window.enable(false));
  await page.waitForFunction(() => document.querySelector("#posts").textContent === "guest,a,b");
  assert.deepEqual(errors, []);
});
