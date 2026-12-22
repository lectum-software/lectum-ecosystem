import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { after, afterEach, before, beforeEach, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const require = createRequire(import.meta.url);

describe("post video delivery lifecycle with real React and delivery client", {
  skip: !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE to an installed Playwright module",
}, () => {
  let browser, page, harness, errors;
  before(async () => {
    const backend = createRequire(path.join(root, "../backend/package.json"));
    const { build } = createRequire(backend.resolve("tsx"))("esbuild");
    const boundaries = {
      "@/api/req/community/feed-flow-transport": `
        export function sendFeedFlowRequest(path,body,signal,assertCurrent){
          assertCurrent();
          return new Promise(resolve=>window.requests.push({path,body,signal,resolve,props:{...window.props}}));
        }`,
      "@/components/privacy/internal-measurement":
        "export const internalMeasurementConsentScope=()=>window.liveScope;",
      "@/components/privacy/measurement-boundary":
        "export const useMeasurementScope=()=>window.scope;",
      "@/utils/analytics-session": "export const ANALYTICS_SESSION_READY_EVENT='session-ready';",
      "@/utils/public-asset-sources": `export const getPublicApiSource=()=>new URL('https://media.example.invalid');
        export const isTrustedPublicAssetUrl=url=>url.origin==='https://media.example.invalid';`,
      "@/components/content-preferences/use-learning-generation":
        "export const currentLearningScope=()=>window.learningGeneration;",
      "@/components/analytics/storage": "export const VISITOR_ID_KEY='visitor';",
      "./storage":
        "export function getOrCreateAnalyticsIdentity(){window.identityReads++;return window.identity;}",
    };
    const result = await build({
      stdin: {
        contents: `import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
          import{usePostVideoDelivery}from'./src/components/analytics/use-post-video-delivery';
          import{LEARNING_RESET_EVENT}from'./src/components/content-preferences/learning-generation';
          window.mount=(config={})=>{
            window.learningGeneration=config.learningGeneration??'initial';
            window.resetLearning=()=>{window.learningGeneration+=':next';flushSync(()=>window.dispatchEvent(new Event(LEARNING_RESET_EVENT)));};
            window.scope=Object.hasOwn(config,'scope')?config.scope:'guest:one';window.liveScope=window.scope;
            window.identity=Object.hasOwn(config,'identity')?config.identity:{visitorId:'visitor',sessionId:'session'};
            window.identityReads=0;window.requests=[];window.renders=[];window.loadStarts=0;
            window.props={professionalId:'A',postId:'post-A',replyId:null,mediaId:'media-A',mediaUrl:'/A.mp4',...config.props};
            function App(){window.delivery=usePostVideoDelivery(window.props);window.renders.push(window.delivery);
              return React.createElement('video',{muted:true,onLoadStart:()=>window.loadStarts++});}
            const root=createRoot(document.getElementById('root'));window.unmount=()=>flushSync(()=>root.unmount());
            window.render=changes=>{Object.assign(window.props,changes);flushSync(()=>root.render(React.createElement(App)));};
            window.resolveRequest=(index,patch={})=>{const request=window.requests[index];request.resolve({status:200,data:{
              status:'ready',exposureId:'00000000-0000-4000-8000-'+String(index+1).padStart(12,'0'),professionalId:request.props.professionalId,
              postId:request.body.postId,replyId:request.body.replyId,mediaId:request.body.mediaId,mediaUrl:request.props.mediaUrl,...patch}});};
            window.render({});
          };`,
        resolveDir: root,
        loader: "tsx",
      },
      bundle: true,
      write: false,
      format: "iife",
      platform: "browser",
      jsx: "automatic",
      alias: { "@": path.join(root, "src") },
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [
        {
          name: "controlled-delivery-boundaries",
          setup(b) {
            b.onResolve({ filter: /^(@\/|\.\/storage$)/ }, ({ path: name }) =>
              name in boundaries ? { path: name, namespace: "delivery-test" } : undefined,
            );
            b.onLoad({ filter: /.*/, namespace: "delivery-test" }, ({ path: name }) => ({
              contents: boundaries[name],
              loader: "js",
            }));
          },
        },
      ],
    });
    harness = result.outputFiles[0].text;
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ channel: "chrome", headless: true });
  });
  after(async () => browser?.close());
  beforeEach(async () => {
    page = await browser.newPage();
    errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => route.abort());
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: harness });
  });
  afterEach(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  const mount = async (config = {}) => page.evaluate((value) => window.mount(value), config);
  const settle = () => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));

  test("normalized media retains the existing receipt for the same asset", async () => {
    await mount({
      props: { existingExposureId: "same-asset", mediaUrl: "/public/files/A.mp4?signature=one" },
    });
    await page.evaluate(() =>
      render({ mediaUrl: "https://media.example.invalid/public/files/A.mp4?signature=one" }),
    );
    assert.equal(await page.evaluate(() => delivery), "same-asset");
    assert.equal(await page.evaluate(() => requests.length), 0);
  });

  test("learning reset replaces a persisted receipt without changing consent or identity", async () => {
    await mount({ props: { existingExposureId: "before-reset" } });
    await page.evaluate(() => resetLearning());
    assert.equal(await page.evaluate(() => delivery), undefined);
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => resolveRequest(0));
    await page.waitForFunction(() => Boolean(delivery));
    assert.notEqual(await page.evaluate(() => delivery), "before-reset");
    assert.equal(await page.evaluate(() => scope), "guest:one");
    assert.deepEqual(await page.evaluate(() => identity), {
      visitorId: "visitor",
      sessionId: "session",
    });
    assert.equal(await page.evaluate(() => props.existingExposureId), "before-reset");
  });

  test("learning reset rejects an in-flight receipt and does not create identity when denied", async () => {
    await mount();
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => {
      resetLearning();
      resolveRequest(0);
    });
    await settle();
    assert.equal(await page.evaluate(() => delivery), undefined);
    await page.waitForFunction(() => requests.length === 2);
    await page.evaluate(() => resolveRequest(1));
    await page.waitForFunction(() => Boolean(delivery));
    await page.evaluate(() => {
      scope = liveScope = null;
      render({});
    });
    const reads = await page.evaluate(() => identityReads);
    await page.evaluate(() => resetLearning());
    assert.equal(await page.evaluate(() => delivery), undefined);
    assert.equal(await page.evaluate(() => identityReads), reads);
    assert.equal(await page.evaluate(() => requests.length), 2);
  });

  test("denied and inactive playback never create identity or request delivery", async () => {
    await mount({ scope: null });
    await page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("session-ready"));
    });
    assert.equal(await page.evaluate(() => identityReads), 0);
    assert.equal(await page.evaluate(() => requests.length), 0);
    await page.evaluate(() => {
      scope = liveScope = "guest:one";
      render({ active: false });
    });
    assert.equal(await page.evaluate(() => identityReads), 0);
    assert.equal(await page.evaluate(() => requests.length), 0);
    await page.evaluate(() => render({ active: true }));
    await page.waitForFunction(() => requests.length === 1);
  });

  test("existingExposureId is reused for the observed owner without new issuance", async () => {
    await mount({ props: { existingExposureId: "existing-exposure" } });
    assert.equal(await page.evaluate(() => delivery), "existing-exposure");
    await page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("session-ready"));
    });
    assert.ok(await page.evaluate(() => identityReads > 0));
    assert.equal(await page.evaluate(() => requests.length), 0);
    await page.evaluate(() => {
      scope = liveScope = null;
      render({});
    });
    assert.equal(await page.evaluate(() => delivery), undefined);
    await page.evaluate(() => {
      scope = liveScope = "guest:two";
      render({ existingExposureId: undefined });
    });
    await page.waitForFunction(() => requests.length === 1);
  });

  for (const change of [
    "scope",
    "visitor",
    "session",
    "professionalId",
    "postId",
    "replyId",
    "mediaId",
    "mediaUrl",
  ]) {
    test(`persisted existing receipt cannot cross ${change} and does not block replacement`, async () => {
      await mount({ props: { existingExposureId: "old-receipt" } });
      assert.equal(await page.evaluate(() => delivery), "old-receipt");
      await page.evaluate((change) => {
        if (change === "scope") scope = liveScope = "account:new";
        else if (change === "visitor") identity = { ...identity, visitorId: "new-visitor" };
        else if (change === "session") identity = { ...identity, sessionId: "new-session" };
        else props[change] = change === "mediaUrl" ? "/new.mp4" : "new-value";
        render({});
      }, change);
      assert.equal(await page.evaluate(() => delivery), undefined);
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.waitForFunction(() => requests.length >= 1);
      await page.evaluate(() => resolveRequest(requests.length - 1));
      await page.waitForFunction(() => Boolean(delivery));
      assert.notEqual(await page.evaluate(() => delivery), "old-receipt");
      const count = await page.evaluate(() => requests.length);
      await page.evaluate(() => {
        render({});
        window.dispatchEvent(new Event("session-ready"));
      });
      assert.equal(await page.evaluate(() => requests.length), count);
    });
  }

  for (const initiallyDenied of [true, false]) {
    test(`existing receipt ${initiallyDenied ? "first seen denied" : "revoked"} is never adopted after permission returns`, async () => {
      await mount({
        scope: initiallyDenied ? null : "guest:one",
        props: { existingExposureId: "old-receipt" },
      });
      await page.evaluate(() => {
        scope = liveScope = null;
        render({});
      });
      const reads = await page.evaluate(() => identityReads);
      assert.equal(await page.evaluate(() => delivery), undefined);
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      assert.equal(await page.evaluate(() => identityReads), reads);
      assert.equal(await page.evaluate(() => requests.length), 0);
      await page.evaluate(() => {
        scope = liveScope = "guest:one";
        render({});
      });
      assert.equal(await page.evaluate(() => delivery), undefined);
      await page.waitForFunction(() => requests.length === 1);
      await page.evaluate(() => resolveRequest(0));
      await page.waitForFunction(() => Boolean(delivery));
      assert.notEqual(await page.evaluate(() => delivery), "old-receipt");
    });
  }

  test("receipt copied to queue survives same owner but is replaced on session-ready without a rerender", async () => {
    await mount();
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => resolveRequest(0));
    await page.waitForFunction(() => Boolean(delivery));
    const old = await page.evaluate(() => delivery);
    await page.evaluate(() => render({ existingExposureId: delivery }));
    assert.equal(await page.evaluate(() => requests.length), 1);
    await page.evaluate(() => {
      identity = { ...identity, sessionId: "next-session" };
      window.dispatchEvent(new Event("session-ready"));
    });
    await page.waitForFunction(() => requests.length === 2);
    assert.equal(await page.evaluate(() => delivery), undefined);
    await page.evaluate(() => resolveRequest(1));
    await page.waitForFunction(() => Boolean(delivery));
    assert.notEqual(await page.evaluate(() => delivery), old);
    assert.equal(await page.evaluate(() => props.existingExposureId), old);
  });

  test("existing receipt first seen without identity needs a fresh lookup once identity is ready", async () => {
    await mount({ identity: null, props: { existingExposureId: "old-receipt" } });
    assert.equal(await page.evaluate(() => delivery), undefined);
    assert.equal(await page.evaluate(() => requests.length), 0);
    await page.evaluate(() => {
      identity = { visitorId: "visitor", sessionId: "session" };
      window.dispatchEvent(new Event("session-ready"));
    });
    await page.waitForFunction(() => requests.length === 1);
    assert.equal(await page.evaluate(() => delivery), undefined);
    await page.evaluate(() => resolveRequest(0));
    await page.waitForFunction(() => Boolean(delivery));
    assert.notEqual(await page.evaluate(() => delivery), "old-receipt");
  });

  test("existing receipt cannot acquire a different owner after a slide remount", async () => {
    await mount({ props: { existingExposureId: "old-receipt" } });
    assert.equal(await page.evaluate(() => delivery), "old-receipt");
    await page.evaluate(() => unmount());
    await mount({
      identity: { visitorId: "new-visitor", sessionId: "new-session" },
      props: { existingExposureId: "old-receipt" },
    });
    assert.equal(await page.evaluate(() => delivery), undefined);
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => resolveRequest(0));
    await page.waitForFunction(() => Boolean(delivery));
    assert.notEqual(await page.evaluate(() => delivery), "old-receipt");
  });

  test("session ready retries missing identity; focus retries unavailable and reuses success", async () => {
    await mount({ identity: null });
    assert.equal(await page.evaluate(() => requests.length), 0);
    await page.evaluate(() => {
      identity = { visitorId: "visitor", sessionId: "session" };
      window.dispatchEvent(new Event("session-ready"));
    });
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => requests[0].resolve({ status: 204, data: null }));
    await settle();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.waitForFunction(() => requests.length === 2);
    await page.evaluate(() => resolveRequest(1));
    await page.waitForFunction(() => Boolean(delivery));
    await page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("session-ready"));
    });
    assert.equal(await page.evaluate(() => requests.length), 2);
    await page.evaluate(() => render({ active: false }));
    assert.equal(await page.evaluate(() => delivery), undefined);
    await page.evaluate(() => render({ active: true }));
    assert.equal(await page.evaluate(() => requests.length), 2);
    assert.ok(await page.evaluate(() => delivery));
  });

  for (const [field, value] of Object.entries({
    professionalId: "B",
    postId: "post-B",
    replyId: "reply-B",
    mediaId: "media-B",
    mediaUrl: "/B.mp4",
  })) {
    test(`late receipt after ${field} replacement cannot bind to the new target`, async () => {
      await mount();
      await page.waitForFunction(() => requests.length === 1);
      await page.evaluate(({ field, value }) => render({ [field]: value }), { field, value });
      await page.waitForFunction(() => requests.length === 2);
      assert.equal(await page.evaluate(() => requests[0].signal.aborted), true);
      await page.evaluate(() =>
        resolveRequest(0, { exposureId: "00000000-0000-4000-8000-000000000001" }),
      );
      await settle();
      assert.equal(await page.evaluate(() => delivery), undefined);
      await page.evaluate(() =>
        resolveRequest(1, { exposureId: "00000000-0000-4000-8000-000000000002" }),
      );
      await page.waitForFunction(() => delivery === "00000000-0000-4000-8000-000000000002");
    });
  }

  for (const change of ["scope", "visitor", "session"]) {
    test(`${change} replacement rejects pending receipts and refreshes the owner on focus`, async () => {
      await mount();
      await page.waitForFunction(() => requests.length === 1);
      await page.evaluate((change) => {
        if (change === "scope") scope = liveScope = "account:new";
        if (change === "visitor") identity = { ...identity, visitorId: "visitor-new" };
        if (change === "session") identity = { ...identity, sessionId: "session-new" };
        resolveRequest(0);
        render({});
      }, change);
      await settle();
      assert.equal(await page.evaluate(() => delivery), undefined);
      if (change !== "scope") await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.waitForFunction(() => requests.length === 2);
      await page.evaluate(() => resolveRequest(1));
      await page.waitForFunction(() => Boolean(delivery));
      const accepted = await page.evaluate(() => delivery);
      await page.evaluate(() => {
        scope = liveScope = null;
        render({});
      });
      assert.equal(await page.evaluate(() => delivery), undefined);
      assert.ok(accepted);
    });
  }

  for (const change of ["scope", "visitor", "session", "media"]) {
    test(`accepted receipt is hidden immediately after ${change} changes`, async () => {
      await mount();
      await page.waitForFunction(() => requests.length === 1);
      await page.evaluate(() => resolveRequest(0));
      await page.waitForFunction(() => Boolean(delivery));
      const previous = await page.evaluate(() => delivery);
      await page.evaluate((change) => {
        if (change === "scope") scope = liveScope = "account:new";
        if (change === "visitor") identity = { ...identity, visitorId: "visitor-new" };
        if (change === "session") identity = { ...identity, sessionId: "session-new" };
        render(change === "media" ? { mediaId: "media-B", mediaUrl: "/B.mp4" } : {});
      }, change);
      assert.equal(await page.evaluate(() => delivery), undefined);
      if (change === "visitor" || change === "session") {
        await page.evaluate(() => window.dispatchEvent(new Event("session-ready")));
      }
      await page.waitForFunction(() => requests.length === 2);
      await page.evaluate(() => resolveRequest(1));
      await page.waitForFunction(() => Boolean(delivery));
      assert.notEqual(await page.evaluate(() => delivery), previous);
    });
  }

  test("revocation before boundary rerender sends no request and rejects the pending receipt", async () => {
    await mount();
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => {
      liveScope = null;
      resolveRequest(0);
    });
    await settle();
    assert.equal(await page.evaluate(() => delivery), undefined);
    const reads = await page.evaluate(() => identityReads);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await settle();
    assert.equal(await page.evaluate(() => identityReads), reads);
    assert.equal(await page.evaluate(() => requests.length), 1);
  });

  test("existing receipt arriving during issuance cancels and supersedes the late result", async () => {
    await mount();
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => render({ existingExposureId: "existing-exposure" }));
    assert.equal(await page.evaluate(() => requests[0].signal.aborted), true);
    await page.evaluate(() => resolveRequest(0));
    await settle();
    assert.equal(await page.evaluate(() => delivery), "existing-exposure");
    assert.equal(await page.evaluate(() => requests.length), 1);
  });

  test("unmount aborts issuance and a late receipt cannot update the consumer", async () => {
    await mount();
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(() => unmount());
    const renders = await page.evaluate(() => window.renders.length);
    assert.equal(await page.evaluate(() => requests[0].signal.aborted), true);
    await page.evaluate(() => resolveRequest(0));
    await settle();
    assert.equal(await page.evaluate(() => window.renders.length), renders);
  });

  test("late exposure id preserves the consumer's playing video and playback position", async () => {
    await mount();
    await page.waitForFunction(() => requests.length === 1);
    await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const context = canvas.getContext("2d"),
        stream = canvas.captureStream(20),
        chunks = [];
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      recorder.ondataavailable = (event) => chunks.push(event.data);
      const finished = new Promise((resolve) => (recorder.onstop = resolve));
      recorder.start();
      let frame = 0;
      const timer = setInterval(() => {
        context.fillStyle = ++frame % 2 ? "red" : "blue";
        context.fillRect(0, 0, 64, 64);
      }, 40);
      await new Promise((resolve) => setTimeout(resolve, 1200));
      recorder.stop();
      await finished;
      clearInterval(timer);
      stream.getTracks().forEach((track) => {
        track.stop();
      });
      window.originalVideo = document.querySelector("video");
      originalVideo.src = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
      originalVideo.loop = true;
      originalVideo.playbackRate = 0.5;
      await originalVideo.play();
    });
    await page.waitForFunction(() => originalVideo.currentTime > 0.1);
    const before = await page.evaluate(() => ({
      time: originalVideo.currentTime,
      loads: loadStarts,
    }));
    await page.evaluate(() => resolveRequest(0));
    await page.waitForFunction(() => Boolean(delivery));
    const after = await page.evaluate(() => ({
      time: originalVideo.currentTime,
      loads: loadStarts,
      paused: originalVideo.paused,
      same: document.querySelector("video") === originalVideo,
    }));
    assert.equal(after.same, true);
    assert.equal(after.paused, false);
    assert.equal(after.loads, before.loads);
    assert.ok(after.time >= before.time, "exposure arrival must not reset playback");
  });
});
