import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import "../../../scripts/register-source-modules.mjs";
import "../../utils/featured-discussion.test.mjs";

test("discussion order survives refetch and changes only on reopen", async (t) => {
  if (!process.env.PLAYWRIGHT_MODULE) return t.skip("Set PLAYWRIGHT_MODULE");
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const require = createRequire(import.meta.url);
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const bundle = await build({
    stdin: {
      contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';
      import{QueryClient,QueryClientProvider}from'@tanstack/react-query';
      import{useDiscussionOrder}from'./src/api/callers/posts/use-discussion-order';
      window.calls=[];window.counter=0;window.fail=false;
      function Inner({id}){const q=useDiscussionOrder(id,'featured',true);window.retry=q.refetch;
        return <div id="result">{q.isError?'error':q.data?.order_token??'loading'}</div>}
      function App(){const[id,setId]=useState('p'),[mounted,setMounted]=useState(true);
        window.setId=setId;window.setMounted=setMounted;return mounted?<Inner id={id}/>:null}
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><App/></QueryClientProvider>);`,
      loader: "tsx",
      resolveDir: root,
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    alias: { "@": path.join(root, "src") },
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "transport",
        setup(b) {
          b.onResolve({ filter: /^@\/api\/req\/posts$/ }, (a) => ({
            path: a.path,
            namespace: "transport",
          }));
          b.onLoad({ filter: /.*/, namespace: "transport" }, () => ({
            loader: "js",
            contents: `
        export async function getPostReplies(id,q){window.calls.push({id,q});if(window.fail)throw Error('expired');
          return {data:[],count:0,page:1,pages:0,order_token:q.orderToken??('snapshot-'+(++window.counter))};}
      `,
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
      body: `<div id="root"></div><script>${bundle.outputFiles[0].text}</script>`,
    }),
  );
  await page.goto("http://localhost/discussion-test");
  await page.waitForFunction(() => document.querySelector("#result")?.textContent === "snapshot-1");
  await page.evaluate(() => retry());
  assert.equal(await page.locator("#result").textContent(), "snapshot-1");
  assert.equal(await page.evaluate(() => calls[1].q.orderToken), "snapshot-1");
  await page.evaluate(() => setId("other"));
  await page.waitForFunction(() => document.querySelector("#result")?.textContent === "snapshot-2");
  await page.evaluate(() => setId("p"));
  await page.waitForFunction(() => document.querySelector("#result")?.textContent === "snapshot-1");
  await page.evaluate(() => {
    window.fail = true;
    return retry();
  });
  await page.waitForFunction(() => document.querySelector("#result")?.textContent === "error");
  assert.equal(await page.evaluate(() => counter), 2);
  await page.evaluate(() => setMounted(false));
  await page.waitForFunction(() => !document.querySelector("#result"));
  await page.evaluate(() => {
    window.fail = false;
    setMounted(true);
  });
  await page.waitForFunction(() => document.querySelector("#result")?.textContent === "snapshot-3");
  assert.deepEqual(errors, []);
});
