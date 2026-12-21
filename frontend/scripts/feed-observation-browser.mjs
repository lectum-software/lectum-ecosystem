import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";

const require = createRequire(import.meta.url);
const domRequire = createRequire(require.resolve("react-dom/client"));
const production = (name, file, resolver = require) =>
  readFileSync(path.join(path.dirname(resolver.resolve(name)), "cjs", file), "utf8");
const source = (file) =>
  ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    fileName: file,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
const modules = {
  react: production("react", "react.production.js"),
  "react/jsx-runtime": production("react", "react-jsx-runtime.production.js"),
  "react-dom": production("react-dom", "react-dom.production.js"),
  "react-dom/client": production("react-dom", "react-dom-client.production.js"),
  scheduler: production("scheduler", "scheduler.production.js", domRequire),
  "@/components/analytics/distribution-observation-events": source(
    "../src/components/analytics/distribution-observation-events.ts",
  ),
  boundary: source("../src/components/community/feed-observation-boundary.tsx"),
};
const bundle = `
const factories = {${Object.entries(modules)
  .map(([name, body]) => `${JSON.stringify(name)}: function(require,module,exports){${body}\n}`)
  .join(",")}};
const cache = {};
function require(name) { if(cache[name]) return cache[name].exports; const module=cache[name]={exports:{}}; factories[name](require,module,module.exports); return module.exports; }
const React = require('react');
const {createRoot} = require('react-dom/client');
const {flushSync} = require('react-dom');
const {FeedObservationBoundary} = require('boundary');
const events = require('@/components/analytics/distribution-observation-events');
window.finished = events.distributionObservationFinished;
let root;
window.mount = (tail) => {
  if(root) flushSync(()=>root.unmount());
  events.clearDistributionObservations();
  root=createRoot(document.getElementById('root'));
  flushSync(()=>root.render(React.createElement(React.Fragment,null,
    React.createElement(FeedObservationBoundary,{exposureId:'a'},React.createElement('article',{style:{height:300}},'A')),
    tail ? React.createElement(FeedObservationBoundary,{exposureId:'b'},React.createElement('article',{style:{height:300}},'B')) : null,
    tail ? React.createElement('div',{style:{height:'150vh'}}) : null
  )));
};`;
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    const page = await browser.newPage({ viewport, offline: true });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setContent('<style>body{margin:0}</style><div id="root"></div>');
    await page.addScriptTag({ content: bundle });
    await page.evaluate(() => mount(true));
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => finished("a")), false);
    await page.evaluate(() => scrollTo(0, 400));
    await page.waitForFunction(() => finished("a"));
    assert.equal(await page.evaluate(() => finished("b")), false);
    await page.evaluate(() => {
      scrollTo(0, 0);
      mount(false);
    });
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => finished("a")), false);
    await page.evaluate(() => {
      const modal = document.createElement("div");
      modal.setAttribute("aria-modal", "true");
      document.body.appendChild(modal);
    });
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => finished("a")), false);
    await page.evaluate(() => document.querySelector('[aria-modal="true"]').remove());
    await page.mouse.wheel(0, 300);
    await page.waitForFunction(() => finished("a"));
    await page.evaluate(() => mount(false));
    await page.waitForTimeout(100);
    await page.evaluate(() => {
      const input = document.createElement("input");
      document.body.appendChild(input);
      input.focus();
    });
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.evaluate(() => finished("a")), false);
    await page.evaluate(() => document.querySelector("input").remove());
    await page.keyboard.press("PageDown");
    await page.waitForFunction(() => finished("a"));
    assert.deepEqual(errors, []);
    console.log(
      `${viewport.width}px: no passive closure; scroll passage and end intent close neutrally; modal isolation passed.`,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
