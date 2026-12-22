import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import ts from "typescript";

// Uses an already installed local browser toolchain; never a personal browser session.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
// Run the backend build first: verify real browser evidence against its admission policy.
const {
  measuredRetention,
} = require("../../backend/dist/modules/video-distribution/retention-snapshot.js");
const source = await readFile(
  new URL("../src/components/analytics/distribution-playback.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
  },
}).outputText;
// Optional first CLI argument selects an installed channel, for example: chrome.
const browser = await chromium.launch({ headless: true, channel: process.argv[2] });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    offline: true,
  });
  const page = await context.newPage();
  await page.setContent(
    '<video muted playsinline style="width:320px;height:240px"></video><div style="height:2000px"></div>',
  );
  await page.evaluate(async (code) => {
    const tracker = await import(
      URL.createObjectURL(new Blob([code], { type: "text/javascript" }))
    );
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const drawing = canvas.getContext("2d");
    let frame = 0;
    window.animationTimer = setInterval(() => {
      drawing.fillStyle = `rgb(${frame++ % 255},100,150)`;
      drawing.fillRect(0, 0, 320, 240);
    }, 33);
    const video = document.querySelector("video");
    video.srcObject = canvas.captureStream(30);
    await video.play();
    window.permitted = true;
    window.samples = [];
    window.passed = 0;
    const accumulator = new tracker.DistributionPlaybackAccumulator();
    const startedAt = performance.now();
    window.attachTracking = (element) =>
      tracker.observeDistributionPlayback({
        video: element,
        accumulator,
        startedAt,
        permitted: () => window.permitted,
        onSnapshot: (snapshot) => window.samples.push(snapshot),
        onPassed: () => {
          window.passed++;
        },
      });
    window.stopTracking = window.attachTracking(video);
  }, compiled);
  await page.waitForFunction(() => window.samples.length > 0, { timeout: 15000 });
  const total = () =>
    page.evaluate(() =>
      (window.samples.at(-1) || []).reduce(
        (sum, interval) => sum + interval.endMs - interval.startMs,
        0,
      ),
    );
  const visibleMs = await total();
  assert.ok(visibleMs >= 3500 && visibleMs <= 5500, `visible time: ${visibleMs}`);
  await page.evaluate(() => window.scrollTo(0, 1000));
  await page.waitForTimeout(5500);
  const offscreenMs = await total();
  assert.equal(await page.evaluate(() => window.passed), 1, "scroll past closes once");
  assert.ok(offscreenMs - visibleMs < 500, `offscreen gained: ${offscreenMs - visibleMs}`);
  await page.evaluate(async () => {
    const oldVideo = document.querySelector("video");
    const oldCleanup = window.stopTracking;
    oldCleanup();
    const replacement = oldVideo.cloneNode();
    replacement.srcObject = oldVideo.srcObject;
    oldVideo.pause();
    oldVideo.replaceWith(replacement);
    window.scrollTo(0, 0);
    await replacement.play();
    window.stopTracking = window.attachTracking(replacement);
    oldCleanup();
  });
  await page.waitForTimeout(5500);
  const remountedMs = await total();
  assert.ok(
    remountedMs - offscreenMs >= 3500 && remountedMs - offscreenMs <= 5500,
    `replacement gained: ${remountedMs - offscreenMs}`,
  );
  const intervals = await page.evaluate(() => window.samples.at(-1));
  const durationMs = Math.max(...intervals.map((interval) => interval.mediaEndMs));
  const retention = measuredRetention(intervals, durationMs);
  assert.ok(retention);
  assert.ok(retention.uniqueWatchedMs > 0);
  assert.ok(retention.uniqueWatchedMs <= durationMs);
  await page.evaluate(() => {
    window.permitted = false;
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(5500);
  assert.equal(await total(), remountedMs);
  await page.evaluate(() => {
    window.stopTracking();
    clearInterval(window.animationTimer);
    for (const track of document.querySelector("video").srcObject.getTracks()) track.stop();
  });
  console.log(
    JSON.stringify({
      visibleMs,
      offscreenMs,
      remountedMs,
      revokedMs: await total(),
      uniqueWatchedMs: retention.uniqueWatchedMs,
      retentionTier: retention.tier,
      passed: true,
    }),
  );
} finally {
  await browser.close();
}
