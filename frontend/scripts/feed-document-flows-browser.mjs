import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const source = await readFile(
  new URL("../src/api/req/community/feed-document-flows.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const html = `<!doctype html><html><body><script type="module">
import { createFeedDocumentFlows } from "/flow.js";
window.flows = createFeedDocumentFlows({
  read: key => sessionStorage.getItem(key),
  write: (key, value) => sessionStorage.setItem(key, value),
  remove: key => sessionStorage.removeItem(key),
  createId: () => crypto.randomUUID(),
});
window.readFlow = () => window.flows.get("local-lifecycle-home");
</script></body></html>`;
const server = createServer((request, response) => {
  response.setHeader("Content-Type", request.url === "/flow.js" ? "text/javascript" : "text/html");
  response.setHeader("Cache-Control", "no-store");
  response.end(request.url === "/flow.js" ? compiled : html);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({ headless: true, channel: process.argv[2] || "chrome" });
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 844 } });
    const page = await context.newPage();
    const url = `http://127.0.0.1:${server.address().port}`;
    await page.goto(url);
    await page.waitForFunction(() => typeof window.readFlow === "function");
    const first = await page.evaluate(() => window.readFlow());
    assert.equal(first.previousStateId, undefined);
    assert.deepEqual(
      await page.evaluate(() => {
        window.dispatchEvent(new Event("focus"));
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
        return window.readFlow();
      }),
      first,
    );
    await page.reload();
    await page.waitForFunction(() => typeof window.readFlow === "function");
    const reloaded = await page.evaluate(() => window.readFlow());
    assert.notEqual(reloaded.stateId, first.stateId);
    assert.equal(reloaded.previousStateId, first.stateId);
    assert.deepEqual(await page.evaluate(() => window.readFlow()), reloaded);
    await context.close();
    console.log(JSON.stringify({ width, stableReturn: true, reloadSuccessor: true }));
  }
} finally {
  await browser?.close();
  server.close();
  await once(server, "close");
}
