import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { after, afterEach, before, beforeEach, describe, test } from "node:test";
import { buildMeasuredContentVideoHarness } from "./measured-content-video-harness.mjs";

const require = createRequire(import.meta.url);
describe("TASK488 inline CommunityMediaBlock and VerticalVideoPlayer delivery lifecycle", {
  skip: !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE to an installed Playwright module",
}, () => {
  let browser, page, harness, media, errors, outbound;
  before(async () => {
    harness = await buildMeasuredContentVideoHarness({ inline: true });
    const globals = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");
    const tokens = globals.match(/:root\s*\{[^}]*\}/u)?.[0];
    assert.ok(tokens);
    harness.css = tokens + harness.css;
    media = await readFile(new URL("../../../public/videos/verification-v1.mp4", import.meta.url));
    browser = await require(process.env.PLAYWRIGHT_MODULE).chromium.launch({
      channel: "chrome",
      headless: true,
    });
  });
  after(async () => browser?.close());
  beforeEach(async () => {
    page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(10000);
    errors = [];
    outbound = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://127.0.0.1:48888") {
        outbound.push(url.href);
        return route.abort();
      }
      if (url.pathname === "/harness")
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${harness.css}
        body{margin:0}#root{width:300px;margin:16px auto}video{width:300px;height:450px;object-fit:contain}</style><div id="root"></div>`,
        });
      if (url.pathname.endsWith(".mp4")) {
        const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? "");
        const start = range ? Number(range[1]) : 0;
        const end = range?.[2] ? Math.min(Number(range[2]), media.length - 1) : media.length - 1;
        return route.fulfill({
          status: range ? 206 : 200,
          contentType: "video/mp4",
          body: media.subarray(start, end + 1),
          headers: {
            "Accept-Ranges": "bytes",
            ...(range ? { "Content-Range": `bytes ${start}-${end}/${media.length}` } : {}),
          },
        });
      }
      if (url.pathname.startsWith("/api/public/analytics/")) return route.fulfill({ status: 204 });
      outbound.push(url.href);
      return route.abort();
    });
    await page.goto("http://127.0.0.1:48888/harness");
    await page.addScriptTag({ content: harness.script });
  });
  afterEach(async () => {
    await page.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
  });
  const wait = (fn) => page.waitForFunction(fn, undefined, { timeout: 10000 });
  for (const reply of [false, true])
    for (const autoplay of [false, true])
      for (const paused of [false, true]) {
        test(`${reply ? "reply" : "post"}/${autoplay ? "autoplay" : "manual"}/${paused ? "paused" : "playing"}: late receipt preserves node, source, time and pause intent`, async () => {
          await page.evaluate((config) => mount(config), { inline: true, reply, autoplay });
          await wait(
            () => document.querySelector('[data-lectum-video-player="true"]')?.readyState >= 2,
          );
          await page.evaluate(async (autoplay) => {
            window.inlineVideo = document.querySelector('[data-lectum-video-player="true"]');
            inlineVideo.playbackRate = 0.25;
            if (!autoplay) {
              inlineVideo.muted = true;
              await inlineVideo.play();
            }
          }, autoplay);
          await wait(() => !inlineVideo.paused && inlineVideo.currentTime > 0.4);
          if (paused) {
            await page.evaluate(() => inlineVideo.pause());
            await wait(() => inlineVideo.paused);
          }
          const before = await page.evaluate(() => {
            window.mediaEvents = [];
            for (const name of ["emptied", "loadstart", "play", "pause", "seeking"])
              inlineVideo.addEventListener(name, () =>
                mediaEvents.push({ name, time: inlineVideo.currentTime }),
              );
            return {
              source: inlineVideo.currentSrc,
              time: inlineVideo.currentTime,
              paused: inlineVideo.paused,
            };
          });
          await page.evaluate(() => resolveRequest());
          await wait(() =>
            bindings.some((binding) => binding.id === "00000000-0000-4000-8000-000000000001"),
          );
          // Let native autoplay dwell (500ms) and ref-driven source effects settle.
          await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 750)));
          const after = await page.evaluate(() => ({
            same: inlineVideo === document.querySelector('[data-lectum-video-player="true"]'),
            source: inlineVideo.currentSrc,
            time: inlineVideo.currentTime,
            paused: inlineVideo.paused,
            events: mediaEvents,
          }));
          assert.equal(after.same, true);
          assert.equal(after.source, before.source);
          assert.equal(after.paused, before.paused, JSON.stringify({ before, after }));
          assert.ok(after.time >= before.time - 0.02, JSON.stringify({ before, after }));
          if (paused)
            assert.ok(Math.abs(after.time - before.time) < 0.02, JSON.stringify({ before, after }));
          assert.deepEqual(after.events, [], JSON.stringify({ before, after }));
        });
      }
});
