import assert from "node:assert/strict";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));

test("Chrome: actual preference menu saves, undoes, isolates identities and works without captions", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Set PLAYWRIGHT_MODULE");
  const require = createRequire(import.meta.url);
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const boundaries = {
    "@/hooks/redux":
      "export const useAppSelector=fn=>fn({user:window.account?{id:window.account,role:'paciente'}:null});",
    "@/hooks/cookies/token": "export const getToken=()=>window.account;",
    "@/hooks/use-auth-token-presence":
      "export const useAuthTokenPresence=()=>Boolean(window.account);",
    "@/store":
      "export const store={getState:()=>({user:window.account?{id:window.account}:null})};",
    "@/api/callers/video-assets":
      "export const useVideoAssetPlayback=()=>({data:window.captions?{captions:{cues:[{text:'caption',start:0,end:10}]}}:null});",
    "@/components/video-captions/edit-menu-item": "export const EditCaptionMenuItem=()=>null;",
    "@/api/req/account/hidden-professionals": `export const readHiddenProfessionals=async()=>({professionalIds:[]});
      export const saveHiddenProfessional=async(input,guard)=>{guard();await new Promise(r=>setTimeout(r,window.delay));guard();if(window.fail)throw Error('offline');window.writes.push(input);return input;};`,
    "@/api/req/account/hidden-themes": `export const readHiddenThemes=async()=>({communityIds:[]});
      export const saveHiddenTheme=async(input,guard)=>{guard();await new Promise(r=>setTimeout(r,window.delay));guard();if(window.fail)throw Error('offline');window.writes.push(input);return input;};`,
  };
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';
        import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{Toaster}from'sonner';
        import{CaptionOverflowMenu}from'./src/components/video-captions/transcript';
        import{readGuestContentExclusions}from'./src/components/content-preferences/guest-content-exclusions';
        window.account=null;window.delay=0;window.fail=false;window.writes=[];window.readGuest=readGuestContentExclusions;
        const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
        function App(){const[account,setAccount]=useState(null);
          window.switchAccount=value=>{window.account=value;setAccount(value);};
          return <main className="m-4 rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-3"><h1 className="text-base font-bold">Conteúdo</h1>
            <CaptionOverflowMenu reference="video-without-captions" preferenceContext={{professionalId:'professional',communityId:'theme'}}/></div>
            <output className="sr-only">{account}</output><Toaster/></main>;}
        createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><App/></QueryClientProvider>);`,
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
        name: "controlled-identity-and-api",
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
  });
  const staticRoot = path.join(root, ".next/static");
  const cssFiles = (await readdir(path.join(staticRoot, "css"))).filter((name) =>
    name.endsWith(".css"),
  );
  const css = (
    await Promise.all(cssFiles.map((name) => readFile(path.join(staticRoot, "css", name), "utf8")))
  ).join("\n");
  const font = css.match(/--font-manrope:([^;}]+)/)?.[1];
  assert.ok(font, "Use actual compiled Lectum typography");
  const html = `<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1">
    ${cssFiles.map((name) => `<link rel="stylesheet" href="/_next/static/css/${name}">`).join("")}
    <style>:root{--font-manrope:${font}}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text}</script></body></html>`;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/_next/static/")) {
      const file = path.resolve(
        staticRoot,
        decodeURIComponent(url.pathname.slice("/_next/static/".length)),
      );
      if (!file.startsWith(staticRoot + path.sep)) {
        res.writeHead(403).end();
        return;
      }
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
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole("button", { name: "Mais ações do vídeo" }).click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    const rect = await menu.boundingBox();
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width);
    assert.equal(await page.getByRole("menuitem", { name: "Ver transcrição" }).count(), 0);
    assert.match(await menu.evaluate((node) => getComputedStyle(node).fontFamily), /Manrope/i);
    assert.equal(
      await page.evaluate(() =>
        [...document.fonts].some(
          (font) => font.status === "loaded" && /Manrope/i.test(font.family),
        ),
      ),
      true,
    );
    assert.equal(await menu.evaluate((node) => node.scrollWidth <= node.clientWidth), true);
    await page.screenshot({ path: path.join(output, `task463-menu-${width}.png`) });
    if (width === 390) {
      const light = await menu.evaluate((node) => getComputedStyle(node).backgroundColor);
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      assert.notEqual(await menu.evaluate((node) => getComputedStyle(node).backgroundColor), light);
      await page.waitForFunction(() =>
        [...document.querySelectorAll('[role="menuitem"]')].every(
          (node) => getComputedStyle(node).color === getComputedStyle(document.body).color,
        ),
      );
      await page.screenshot({ path: path.join(output, "task463-menu-dark.png") });
      await page.evaluate(() => document.documentElement.classList.remove("dark"));
    }
    await page.keyboard.press("ArrowDown");
    assert.match(
      await page.evaluate(() => document.activeElement.textContent),
      /Não tenho interesse/,
    );
    await page.keyboard.press("ArrowUp");
    assert.match(await page.evaluate(() => document.activeElement.textContent), /Não mostrar/);
    await page.getByRole("menuitem", { name: "Não mostrar este profissional" }).click();
    await page.getByText("Preferência salva.", { exact: true }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.readGuest().hiddenProfessionalIds), [
      "professional",
    ]);
    await page.getByRole("button", { name: "Desfazer", exact: true }).last().click();
    await page.getByText("Preferência restaurada.", { exact: true }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.readGuest().hiddenProfessionalIds), []);
    await page.evaluate(() => {
      window.switchAccount("account-a");
      window.fail = true;
    });
    await page.getByRole("button", { name: "Mais ações do vídeo" }).click();
    await page.getByRole("menuitem", { name: "Não tenho interesse neste tema" }).click();
    await page.getByRole("alert").filter({ hasText: "Não foi possível salvar" }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    await page.evaluate(() => {
      window.fail = false;
      window.delay = 250;
    });
    await page.getByRole("menuitem", { name: "Não tenho interesse neste tema" }).click();
    await page.evaluate(() => window.switchAccount("account-b"));
    await page.getByRole("alert").filter({ hasText: "Não foi possível salvar" }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    await page.evaluate(() => {
      window.delay = 0;
    });
    await page.getByRole("menuitem", { name: "Não tenho interesse neste tema" }).click();
    await menu.waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.writes), [
      { communityId: "theme", hidden: true },
    ]);
    await page.evaluate(() => window.switchAccount("professional"));
    await page.getByRole("button", { name: "Mais ações do vídeo" }).click();
    assert.equal(
      await page.getByRole("menuitem", { name: "Não mostrar este profissional" }).count(),
      0,
    );
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    assert.equal(
      await page
        .getByRole("button", { name: "Mais ações do vídeo" })
        .evaluate((node) => node === document.activeElement),
      true,
    );
    await page.evaluate(() => {
      window.captions = true;
      window.switchAccount("account-c");
    });
    await page.getByRole("button", { name: "Mais ações do vídeo" }).click();
    assert.equal(await page.getByRole("menuitem", { name: "Ver transcrição" }).count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
});
