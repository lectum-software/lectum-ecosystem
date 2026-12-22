import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, afterEach, before, beforeEach, describe, test } from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const domRequire = createRequire(require.resolve("react-dom/client"));
const production = (name, file, resolver = require) =>
  readFileSync(path.join(path.dirname(resolver.resolve(name)), "cjs", file), "utf8");
const modules = {
  react: production("react", "react.production.js"),
  "react-dom": production("react-dom", "react-dom.production.js"),
  "react-dom/client": production("react-dom", "react-dom-client.production.js"),
  scheduler: production("scheduler", "scheduler.production.js", domRequire),
  "@/api/req/community/feed-flow-transport": "exports.sendFeedFlowRequest=()=>{};",
  "@/api/req/directory/presentation-delivery-client": `
    exports.presentationDeliveryOwner=x=>x?JSON.stringify([x.scope,x.visitor_id,x.session_id]):null;
    exports.requestPresentationDelivery=(command,signal,options)=>new Promise(resolve=>{
      window.requests.push({command,signal,resolve,owner:exports.presentationDeliveryOwner(options.identity())});
    });
  `,
  "@/components/privacy/internal-measurement":
    "exports.internalMeasurementConsentScope=()=>window.scope;",
  "@/components/privacy/measurement-boundary": "exports.useMeasurementScope=()=>window.scope;",
  "@/utils/analytics-session": "exports.ANALYTICS_SESSION_READY_EVENT='session-ready';",
  "@/utils/media": "exports.resolvePublicMediaUrl=x=>x;",
  "./storage": "exports.getOrCreateAnalyticsIdentity=()=>window.identity;",
  "./use-presentation-exposure-tracking": ts.transpileModule(
    readFileSync(new URL("./use-presentation-exposure-tracking.ts", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText,
  "./distribution-exposure-binding": `
    exports.bindDistributionExposure=(video,id,scope)=>{
      window.bindings.push({id,scope,video});
      return ()=>window.detached.push(id);
    };
  `,
  hook: ts.transpileModule(
    readFileSync(new URL("./use-presentation-delivery.ts", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText,
};
const factories = Object.entries(modules)
  .map(
    ([name, source]) => `${JSON.stringify(name)}:function(require,module,exports){\n${source}\n}`,
  )
  .join(",");
const harness = `
  const factories={${factories}},cache={};
  function require(name){if(cache[name])return cache[name].exports;const module=cache[name]={exports:{}};factories[name](require,module,module.exports);return module.exports;}
  const React=require('react'),{createRoot}=require('react-dom/client'),{flushSync}=require('react-dom');
  const {usePresentationDelivery}=require('hook');
  window.scope='guest:one';window.identity={visitorId:'visitor',sessionId:'session'};
  window.requests=[];window.props={professionalId:'A',mediaUrl:'/A.mp4',surface:'directory'};
  window.bindings=[];window.detached=[];window.readyCallbacks=[];
  function App(){
    window.delivery=usePresentationDelivery(window.props);
    window.readyCallbacks.push(window.delivery.handleVideoReady);
    return React.createElement('video',{ref:window.delivery.handleVideoReady});
  }
  const root=createRoot(document.getElementById('root'));
  window.render=changes=>{Object.assign(window.props,changes);flushSync(()=>root.render(React.createElement(App)));};
  window.resolveRequest=(index,id)=>requests[index].resolve(id?{exposureId:id,owner:requests[index].owner}:null);
  window.render({});
`;

describe("presentation delivery lifecycle in real React", {
  skip: !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE to an installed Playwright module",
}, () => {
  let browser, page, errors;
  before(async () => {
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ channel: "chrome", headless: true });
  });
  after(async () => browser?.close());
  beforeEach(async () => {
    page = await browser.newPage();
    errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: harness });
    await page.waitForFunction(() => requests.length === 1);
  });
  afterEach(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });

  test("delivery arrival rebinds measurement without replacing the player callback", async () => {
    await page.evaluate(() => resolveRequest(0, "exposure-A"));
    await page.waitForFunction(() => bindings.some((binding) => binding.id === "exposure-A"));
    assert.equal(
      await page.evaluate(() => readyCallbacks.every((callback) => callback === readyCallbacks[0])),
      true,
    );
    assert.equal(
      await page.evaluate(() => bindings.at(-1).video === document.querySelector("video")),
      true,
    );
    await page.evaluate(() => render({ active: false }));
    assert.equal(
      await page.evaluate(() => readyCallbacks.every((callback) => callback === readyCallbacks[0])),
      true,
    );
    assert.equal(await page.evaluate(() => detached.includes("exposure-A")), true);
  });
  test("a replaced professional cannot inherit the late delivery", async () => {
    await page.evaluate(() => render({ professionalId: "B", mediaUrl: "/B.mp4" }));
    await page.waitForFunction(() => requests.length === 2);
    assert.equal(await page.evaluate(() => requests[0].signal.aborted), true);
    await page.evaluate(() => {
      resolveRequest(1, "exposure-B");
      resolveRequest(0, "exposure-A");
    });
    await page.waitForFunction(() => delivery.exposureId === "exposure-B");
  });
  test("inactive playback loses attribution and resuming reuses a valid delivery", async () => {
    await page.evaluate(() => resolveRequest(0, "exposure-A"));
    await page.waitForFunction(() => delivery.exposureId === "exposure-A");
    await page.evaluate(() => render({ active: false }));
    assert.equal(await page.evaluate(() => delivery.exposureId), undefined);
    await page.evaluate(() => render({ active: true }));
    await page.waitForFunction(() => delivery.exposureId === "exposure-A");
    assert.equal(await page.evaluate(() => requests.length), 1);
  });
  test("revocation and a new consent do not reuse the previous exposure", async () => {
    await page.evaluate(() => resolveRequest(0, "exposure-A"));
    await page.waitForFunction(() => delivery.exposureId === "exposure-A");
    await page.evaluate(() => {
      scope = null;
      render({});
    });
    assert.equal(await page.evaluate(() => delivery.exposureId), undefined);
    await page.evaluate(() => {
      scope = "guest:two";
      render({});
    });
    await page.waitForFunction(() => requests.length === 2);
    assert.equal(await page.evaluate(() => delivery.exposureId), undefined);
    await page.evaluate(() => resolveRequest(1, "exposure-new"));
    await page.waitForFunction(() => delivery.exposureId === "exposure-new");
  });
  test("session registration retries an unavailable delivery; focus does not duplicate it", async () => {
    await page.evaluate(() => resolveRequest(0, null));
    await page.evaluate(() => window.dispatchEvent(new Event("session-ready")));
    await page.waitForFunction(() => requests.length === 2);
    await page.evaluate(() => resolveRequest(1, "exposure-A"));
    await page.waitForFunction(() => delivery.exposureId === "exposure-A");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    assert.equal(await page.evaluate(() => requests.length), 2);
  });
});
