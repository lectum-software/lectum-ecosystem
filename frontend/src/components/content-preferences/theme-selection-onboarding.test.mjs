import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("theme transport checks ownership after asynchronous authentication for reads and writes", async (t) => {
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const directory = await mkdtemp(path.join(root, ".theme-transport-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const outfile = path.join(directory, "transport.cjs");
  await build({
    stdin: {
      contents: `export * from './src/api/req/account/content-preferences';export * from './src/api/req/account/hidden-themes';export {explicitThemeFeed} from './src/api/req/community/explicit-theme-feed';export {explicitCommunityPosts} from './src/api/req/community/explicit-community-posts';export {transport} from '@/api/handle';export {setToken} from '@/hooks/cookies/token';`,
      loader: "ts",
      resolveDir: root,
    },
    bundle: true,
    outfile,
    platform: "node",
    format: "cjs",
    packages: "external",
    plugins: [
      {
        name: "transport-boundary",
        setup(b) {
          b.onResolve({ filter: /^(@\/api\/handle|@\/hooks\/cookies\/token)$/ }, (args) => ({
            path: args.path,
            namespace: "test",
          }));
          b.onLoad({ filter: /.*/, namespace: "test" }, (args) => ({
            loader: "js",
            resolveDir: root,
            contents:
              args.path === "@/hooks/cookies/token"
                ? `let token=null;export const getToken=()=>token;export const setToken=value=>{token=value};`
                : `import axios from 'axios';export const transport=axios.create();export const handleReq=({config,body,method,url})=>transport.request({...config,data:body,method,url}).then(response=>response.data);`,
          }));
        },
      },
    ],
  });
  const api = createRequire(import.meta.url)(outfile);
  const sent = [];
  api.transport.defaults.adapter = async (config) => {
    sent.push(config);
    return {
      data: { action: "select", communityIds: ["a"] },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
  for (const invoke of [
    (guard) => api.readThemePreferences(undefined, guard),
    (guard) => api.saveThemePreferences({ action: "select", communityIds: ["a"] }, guard),
    (guard) => api.addThemeInterest("a", guard),
    (guard) => api.replaceThemePreferences([], guard),
    (guard) => api.readHiddenThemes(new AbortController().signal, guard),
    (guard) => api.saveHiddenTheme({ communityId: "a", hidden: true }, guard),
  ]) {
    let release;
    let intercepted;
    const entered = new Promise((resolve) => {
      intercepted = resolve;
    });
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const interceptor = api.transport.interceptors.request.use(async (config) => {
      intercepted();
      await gate;
      return config;
    });
    let current = true;
    const pending = invoke(() => {
      if (!current) throw new Error("Context changed");
    });
    const rejected = assert.rejects(pending, /Context changed/);
    await entered;
    current = false;
    release();
    await rejected;
    api.transport.interceptors.request.eject(interceptor);
  }
  assert.equal(sent.length, 0);
  await api.saveThemePreferences({ action: "select", communityIds: ["a"] }, () => {});
  assert.deepEqual(JSON.parse(sent[0].data), { action: "select", communityIds: ["a"] });
  await api.explicitThemeFeed({ limit: 10 }, ["sensitive-theme"]);
  assert.deepEqual(JSON.parse(sent[1].data), { themeCommunityIds: ["sensitive-theme"] });
  assert.ok(!sent[1].url.includes("sensitive-theme"));
  api.setToken("account-a");
  await api.explicitThemeFeed({ limit: 10 }, ["guest-choice"]);
  assert.deepEqual(JSON.parse(sent[2].data), { themeCommunityIds: [] });
  const interceptor = api.transport.interceptors.request.use(async (config) => {
    api.setToken("account-b");
    return config;
  });
  await assert.rejects(api.explicitThemeFeed({}, ["a"]), /Context changed/);
  api.transport.interceptors.request.eject(interceptor);
  assert.equal(sent.length, 3);
  const signal = new AbortController().signal;
  await api.readHiddenThemes(signal, () => {});
  await api.saveHiddenTheme({ communityId: "private-theme", hidden: true }, () => {});
  assert.equal(sent[3].method, "get");
  assert.equal(sent[3].signal, signal);
  assert.equal(sent[4].method, "put");
  assert.equal(sent[4].url, "/api/private/account/content-preferences/hidden-themes");
  assert.deepEqual(JSON.parse(sent[4].data), { communityId: "private-theme", hidden: true });
  assert.ok(!sent[4].url.includes("private-theme"));
  globalThis.window = {
    localStorage: {
      getItem: () =>
        JSON.stringify({
          hiddenCommunityIds: ["hidden-theme"],
          hiddenProfessionalIds: ["hidden-professional"],
        }),
    },
  };
  try {
    api.setToken(null);
    await api.explicitThemeFeed({}, []);
    assert.deepEqual(JSON.parse(sent[5].data), {
      themeCommunityIds: [],
      hiddenCommunityIds: ["hidden-theme"],
      hiddenProfessionalIds: ["hidden-professional"],
    });
    assert.ok(!sent[5].url.includes("hidden-theme"));
    api.setToken("account-c");
    await api.explicitThemeFeed({}, []);
    assert.deepEqual(JSON.parse(sent[6].data), { themeCommunityIds: [] });
    assert.equal(await api.explicitCommunityPosts("community", {}), null);
    assert.equal(sent.length, 7);
    api.setToken(null);
    assert.equal(await api.explicitCommunityPosts("community", { search: "query" }), null);
    assert.equal(await api.explicitCommunityPosts("community", { sort: "recent" }), null);
    await api.explicitCommunityPosts("community", { limit: 1 });
    assert.deepEqual(JSON.parse(sent[7].data), { hiddenProfessionalIds: ["hidden-professional"] });
    assert.equal(sent[7].url, "/api/private/community/community/posts/preferences?limit=1");
    const changed = api.transport.interceptors.request.use(async (config) => {
      api.setToken("signed-in");
      return config;
    });
    await assert.rejects(api.explicitCommunityPosts("community", {}), /Context changed/);
    api.transport.interceptors.request.eject(changed);
    assert.equal(sent.length, 8);
    api.setToken(null);
    api.transport.defaults.adapter = async () => {
      throw { response: { status: 404 } };
    };
    assert.equal(await api.explicitCommunityPosts("community", {}), null);
    api.transport.defaults.adapter = async () => {
      throw { response: { status: 503 } };
    };
    await assert.rejects(api.explicitCommunityPosts("community", {}));
  } finally {
    delete globalThis.window;
  }
});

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
      import{useHomeThemeOnboarding}from'./src/components/content-preferences/use-home-theme-onboarding';
      window.records={};window.calls=[];window.moves=[];window.changes=[];window.delay=0;window.dispatchDelay=0;window.pendingSaves=0;window.abortedReads=0;window.failRead=false;
      function App(){const[user,setUser]=useState(null),[ready,setReady]=useState(false),[route,setRoute]=useState('/'),[mounted,setMounted]=useState(true);
      window.user=user;window.route=route;window.setUser=setUser;window.setReady=setReady;window.setRoute=setRoute;window.setMounted=setMounted;
      const onboarding=useHomeThemeOnboarding(ready&&mounted,user);window.feedReady=onboarding.ready;window.preferenceIds=onboarding.communityIds;
      return onboarding.props?<ThemeSelectionOnboarding {...onboarding.props} onPreferencesChanged={ids=>window.changes.push(ids)}/>:null;}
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
                /^(next\/navigation|@\/api\/req\/account\/content-preferences|@\/api\/callers\/community|@\/hooks\/use-auth-token-presence)$/,
            },
            (a) => ({ path: a.path, namespace: "isolated" }),
          );
          b.onLoad({ filter: /.*/, namespace: "isolated" }, (a) => ({
            loader: "js",
            contents:
              a.path === "next/navigation"
                ? "export const usePathname=()=>window.route;export const useRouter=()=>({push:href=>window.moves.push(href)});"
                : a.path.includes("use-auth-token-presence")
                  ? "export const useAuthTokenPresence=()=>Boolean(window.user);"
                  : a.path.includes("callers")
                    ? "export const useFeedCommunityOptions=()=>({data:[{id:'a',name:'Ansiedade',slug:'ansiedade'},{id:'b',name:'Relacionamentos',slug:'relacionamentos'}],isPending:false,isError:false,refetch:async()=>{}});"
                    : `export async function readThemePreferences(signal,assertOwner){assertOwner?.();signal?.addEventListener('abort',()=>window.abortedReads++);const id=window.user;window.calls.push(['read',id]);await new Promise(r=>setTimeout(r,window.delay));if(window.failRead)throw Error('offline');return window.records[id]??{action:'unselected',communityIds:[]};}
                 export async function saveThemePreferences(body,assertOwner){window.pendingSaves++;if(window.dispatchDelay)await new Promise(r=>setTimeout(r,window.dispatchDelay));assertOwner?.();const id=window.user;window.calls.push(['save',id,body]);await new Promise(r=>setTimeout(r,window.delay));window.records[id]=body;return body;}`,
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
  await page.getByRole("button", { name: "Ansiedade", exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => window.feedReady),
    true,
    "Resolved preferences allow the feed while the optional theme prompt remains open",
  );
  await page.getByRole("button", { name: "Ansiedade", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.waitForFunction(() => window.moves.length === 1);
  assert.deepEqual(await page.evaluate(() => window.moves), ["/comunidades/ansiedade"]);
  await page.waitForFunction(() => window.feedReady);
  assert.deepEqual(await page.evaluate(() => window.preferenceIds), ["a"]);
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
  // A request still waiting for authentication must not be dispatched for the next account.
  await page.evaluate(() => {
    window.failRead = false;
    window.setUser("account-d");
    window.dispatchDelay = 300;
    window.pendingSaves = 0;
  });
  await page.getByRole("button", { name: "Ansiedade", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.waitForFunction(() => window.pendingSaves === 1);
  const savesBeforeSwitch = await page.evaluate(
    () => window.calls.filter((c) => c[0] === "save").length,
  );
  await page.evaluate(() => window.setUser("account-a"));
  await page.waitForTimeout(400);
  assert.equal(
    await page.evaluate(() => window.calls.filter((c) => c[0] === "save").length),
    savesBeforeSwitch,
  );
  assert.deepEqual(await page.evaluate(() => window.records["account-a"].communityIds), ["a", "b"]);
  assert.equal(await page.evaluate(() => window.records["account-d"]), undefined);
  assert.ok(await page.evaluate(() => window.abortedReads > 0));
  assert.deepEqual(errors, []);
});
