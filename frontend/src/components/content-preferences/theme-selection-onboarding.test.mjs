import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("onboarding uses account-scoped persistence, waits for identity and never redirects on return", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Set PLAYWRIGHT_MODULE");
  const require = createRequire(import.meta.url);
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';
      import{ThemeSelectionOnboarding}from'./src/components/content-preferences/theme-selection-onboarding';
      window.records={};window.calls=[];window.moves=[];window.changes=[];window.delay=0;window.failRead=false;
      function App(){const[user,setUser]=useState(null),[ready,setReady]=useState(false),[route,setRoute]=useState('/'),[mounted,setMounted]=useState(true);
      window.user=user;window.route=route;window.setUser=setUser;window.setReady=setReady;window.setRoute=setRoute;window.setMounted=setMounted;
      return mounted?<ThemeSelectionOnboarding userId={user} sessionReady={ready} onPreferencesChanged={ids=>window.changes.push(ids)}/>:null;}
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
    plugins: [
      {
        name: "isolated-transport",
        setup(b) {
          b.onResolve(
            {
              filter:
                /^(next\/navigation|@\/api\/req\/account\/content-preferences|@\/api\/callers\/community)$/,
            },
            (a) => ({ path: a.path, namespace: "isolated" }),
          );
          b.onLoad({ filter: /.*/, namespace: "isolated" }, (a) => ({
            loader: "js",
            contents:
              a.path === "next/navigation"
                ? "export const usePathname=()=>window.route;export const useRouter=()=>({push:href=>window.moves.push(href)});"
                : a.path.includes("callers")
                  ? "export const useFeedCommunityOptions=()=>({data:[{id:'a',name:'Ansiedade',slug:'ansiedade'},{id:'b',name:'Relacionamentos',slug:'relacionamentos'}],isPending:false,isError:false,refetch:async()=>{}});"
                  : `export async function readThemePreferences(){const id=window.user;window.calls.push(['read',id]);await new Promise(r=>setTimeout(r,window.delay));if(window.failRead)throw Error('offline');return window.records[id]??{action:'unselected',communityIds:[]};}
                 export async function saveThemePreferences(body){const id=window.user;window.calls.push(['save',id,body]);await new Promise(r=>setTimeout(r,window.delay));window.records[id]=body;return body;}`,
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><body><div id="root"></div><script>${bundle.outputFiles[0].text}</script></body></html>`,
    }),
  );
  await page.goto("http://theme-onboarding.test/");
  await page.waitForFunction(() => typeof window.setReady === "function");
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await page.evaluate(() => window.setReady(true));
  await page.getByRole("button", { name: "Ansiedade", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.waitForFunction(() => window.moves.length === 1);
  assert.deepEqual(await page.evaluate(() => window.moves), ["/comunidades/ansiedade"]);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await page.reload();
  await page.waitForFunction(() => typeof window.setReady === "function");
  await page.evaluate(() => window.setReady(true));
  await page.waitForFunction(() => window.changes.length > 0);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.deepEqual(await page.evaluate(() => window.moves), []);
  // A guest preference never silently becomes the signed-in account's selection.
  await page.evaluate(() => {
    window.setUser("account-a");
  });
  await page.getByRole("button", { name: "Ansiedade", exact: true }).waitFor();
  await page.getByRole("button", { name: "Ansiedade", exact: true }).click();
  await page.getByRole("button", { name: "Relacionamentos", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.waitForFunction(() => window.records["account-a"]?.action === "select");
  assert.deepEqual(await page.evaluate(() => window.records["account-a"].communityIds), ["a", "b"]);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.evaluate(() => window.setRoute("/comunidades/ansiedade"));
  await page.evaluate(() => window.setUser("account-b"));
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page.evaluate(() => window.setRoute("/"));
  await page.getByRole("button", { name: "Pular", exact: true }).waitFor();
  // Leave while a save is in flight: no destination or preference notification may leak.
  await page.evaluate(() => {
    window.delay = 250;
  });
  await page.getByRole("button", { name: "Ansiedade", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.evaluate(() => window.setUser("account-a"));
  await page.waitForFunction(() => window.records["account-b"]?.action === "select");
  await page.waitForFunction(() => window.changes.at(-1)?.length === 2);
  assert.deepEqual(await page.evaluate(() => window.moves), []);
  await page.evaluate(() => {
    window.delay = 0;
    window.failRead = true;
    window.setUser("account-c");
  });
  await page.waitForFunction(() =>
    window.calls.some((c) => c[0] === "read" && c[1] === "account-c"),
  );
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.deepEqual(errors, []);
});
