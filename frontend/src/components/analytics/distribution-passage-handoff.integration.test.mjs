import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../../", import.meta.url));

test("TASK489 explicit reels passage releases inline ownership and unblocks the next batch", {
  skip: !process.env.PLAYWRIGHT_MODULE,
  timeout: 60000,
}, async (t) => {
  const backend = createRequire(path.join(root, "../backend/package.json"));
  const { build } = createRequire(backend.resolve("tsx"))("esbuild");
  const boundaries = {
    "@/components/privacy/internal-measurement":
      "export const hasInternalMeasurementConsent=()=>true;",
    "@/hooks/cookies/token": "export const getToken=()=>null;export const getBearerToken=()=>null;",
    "@/utils/public-asset-sources":
      "export const getPublicApiSource=()=>new URL('http://127.0.0.1:48889');",
    "./storage":
      "export const getOrCreateAnalyticsIdentity=()=>({visitorId:'visitor',sessionId:'session'});",
  };
  const bundle = await build({
    stdin: {
      contents: `
        import {bindDistributionExposure} from './src/components/analytics/distribution-exposure-binding';
        import {distributionPlaybackProtected,subscribeDistributionPlaybackProtection} from './src/components/analytics/distribution-playback-protection';
        import {markDistributionObservationFinished,distributionObservationFinished,subscribeDistributionObservations} from './src/components/analytics/distribution-observation-events';
        import {createFeedFlowController} from './src/api/req/community/feed-flow-controller';
        import {createFeedDeliverySession} from './src/api/req/community/feed-delivery-session';
        Object.assign(window,{bindDistributionExposure,distributionPlaybackProtected,markDistributionObservationFinished,distributionObservationFinished});
        window.calls=[];window.network=[];
        window.fetch=async(url)=>{network.push(url);return new Response(JSON.stringify({accepted:true}),{status:200});};
        const item=id=>({exposureId:id,professionalId:'pro',post:{id,community:{id:'theme'},author:{id:'pro'}}});
        const controller=createFeedFlowController({stateId:'state',context:{surface:'home'},owner:()=> 'owner',
          observed:distributionObservationFinished,protected:distributionPlaybackProtected,
          client:{request:async({action})=>{calls.push(action);return {status:'ready',stateId:'state',revision:action==='advance'?1:0,
            videos:[item(action==='advance'?'next':'exposure')],changes:[]};},
            close:async({revision})=>{calls.push('close');return {status:'closed',revision:revision+1};}}});
        window.session=createFeedDeliverySession(controller,distributionObservationFinished);
        const unobserve=subscribeDistributionObservations(()=>session.observationChanged());
        const unprotect=subscribeDistributionPlaybackProtection(()=>session.observationChanged());
        window.cleanup=()=>{unobserve();unprotect();session.dispose();};
      `,
      resolveDir: root,
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    alias: { "@": path.join(root, "src") },
    plugins: [
      {
        name: "isolated-playback-boundaries",
        setup(b) {
          b.onResolve({ filter: /^(@\/|\.\/storage$)/ }, ({ path: name }) =>
            name in boundaries ? { path: name, namespace: "handoff-test" } : undefined,
          );
          b.onLoad({ filter: /.*/, namespace: "handoff-test" }, ({ path: name }) => ({
            contents: boundaries[name],
            loader: "js",
          }));
        },
      },
    ],
  });
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => route.abort());
  await page.setContent(
    '<style>body{margin:0}video{display:block;width:320px;height:240px}dialog{padding:0;border:0}</style><video id="inline" muted playsinline></video><dialog aria-modal="true"><video id="reels" muted playsinline></video></dialog>',
  );
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(async () => {
    window.inline = document.querySelector("#inline");
    window.reels = document.querySelector("#reels");
    window.dialog = document.querySelector("dialog");
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext("2d");
    window.stream = canvas.captureStream(10);
    window.paint = setInterval(() => context.clearRect(0, 0, 320, 240), 50);
    inline.srcObject = stream;
    reels.srcObject = stream;
    window.detachInline = bindDistributionExposure(inline, "exposure", "consent");
    await inline.play();
    await session.start();
  });
  await page.waitForFunction(() => !inline.paused && inline.currentTime > 0);
  assert.equal(await page.evaluate(() => distributionPlaybackProtected("exposure")), true);
  await page.evaluate(async () => {
    inline.pause();
    dialog.showModal();
    window.detachReels = bindDistributionExposure(reels, "exposure", "consent");
    await reels.play();
    reels.pause();
  });
  assert.equal(
    await page.evaluate(() => distributionPlaybackProtected("exposure")),
    true,
    "pause/menu keeps protection",
  );
  await page.evaluate(() => {
    window.menu = document.createElement("dialog");
    menu.setAttribute("aria-modal", "true");
    document.body.append(menu);
    menu.showModal();
  });
  assert.equal(await page.evaluate(() => distributionPlaybackProtected("exposure")), true);
  assert.equal(await page.evaluate(() => distributionObservationFinished("exposure")), false);
  await page.evaluate(() => {
    menu.close();
    menu.remove();
    detachReels();
    dialog.close();
  });
  assert.equal(
    await page.evaluate(() => distributionPlaybackProtected("exposure")),
    true,
    "closing without passage preserves inline handoff",
  );
  await page.evaluate(async () => {
    dialog.showModal();
    window.detachReels = bindDistributionExposure(reels, "exposure", "consent");
    await reels.play();
  });
  assert.equal(await page.evaluate(async () => (await session.loadMore()).pending), true);
  await page.evaluate(() => {
    // Queue selection changes before the outgoing slide fully leaves the viewport.
    markDistributionObservationFinished("exposure");
    reels.pause();
    detachReels();
  });
  assert.equal(await page.evaluate(() => reels.ended), false);
  assert.equal(await page.evaluate(() => distributionObservationFinished("exposure")), true);
  assert.equal(
    await page.evaluate(() => distributionPlaybackProtected("exposure")),
    false,
    "passed reels must not leave its inline owner protected behind the modal",
  );
  await page.waitForFunction(() =>
    session.getSnapshot().videos.some((v) => v.exposureId === "next"),
  );
  assert.deepEqual(await page.evaluate(() => calls), ["start", "resume", "close", "advance"]);
  await page.evaluate(async () => {
    window.detachReels = bindDistributionExposure(reels, "exposure", "consent");
    await reels.play();
  });
  assert.equal(
    await page.evaluate(() => distributionPlaybackProtected("exposure")),
    true,
    "actual replay reacquires protection",
  );
  await page.evaluate(() => {
    markDistributionObservationFinished("exposure");
    reels.pause();
    detachReels();
  });
  assert.equal(
    await page.evaluate(() => distributionPlaybackProtected("exposure")),
    false,
    "repeated passage releases an already observed receipt",
  );
  await page.evaluate(() => {
    cleanup();
    detachInline();
    dialog.close();
    clearInterval(paint);
    for (const track of stream.getTracks()) track.stop();
  });
  assert.deepEqual(errors, []);
});
