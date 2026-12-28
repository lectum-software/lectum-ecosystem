import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { after, afterEach, before, beforeEach, describe, test } from "node:test";
import { buildMeasuredContentVideoHarness } from "./measured-content-video-harness.mjs";

const require = createRequire(import.meta.url);
const receipt = "00000000-0000-4000-8000-000000000001";
const existing = "00000000-0000-4000-8000-000000000099";
describe("TASK488 measured slide and viewer with real persistent player and queue", {
  skip: !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE to an installed Playwright module",
}, () => {
  let browser, page, harness, media, errors, outbound, analyticsRequests;
  before(async () => {
    harness = await buildMeasuredContentVideoHarness();
    const globals = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");
    const tokens = globals.match(/:root\s*\{[^}]*\}/u)?.[0];
    assert.ok(tokens, "Use the application's visual tokens in the harness");
    harness.css = tokens + harness.css;
    // The shipped MP4 has seek metadata; MediaRecorder WebM lacks a reliable initial seek.
    media = await readFile(new URL("../../../public/videos/verification-v1.mp4", import.meta.url));
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ channel: "chrome", headless: true });
  });
  after(async () => browser?.close());
  beforeEach(async () => {
    page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(8000);
    errors = [];
    outbound = [];
    analyticsRequests = [];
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
        body{margin:0}#root{height:100vh}video{width:100%;height:100%;object-fit:contain}</style><div id="root"></div>`,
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
      if (url.pathname.startsWith("/api/public/analytics/")) {
        analyticsRequests.push({ path: url.pathname, body: route.request().postDataJSON() });
        return route.fulfill({ status: 204 });
      }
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
  const mount = async (config = {}) => page.evaluate((config) => window.mount(config), config);
  const wait = (fn) => page.waitForFunction(fn, undefined, { timeout: 8000 });
  const playing = async () => {
    await wait(() => {
      const video = document.querySelector('[data-reels-persistent-player="true"]');
      return video && video.readyState >= 2 && !video.paused;
    });
    await page.evaluate(() => {
      window.originalVideo = document.querySelector('[data-reels-persistent-player="true"]');
      originalVideo.playbackRate = 0.25;
    });
    await wait(() => originalVideo.currentTime > 0.3);
  };
  const next = async () => {
    await page.locator("dialog[data-reels-viewer]").press("ArrowDown");
    await wait(() => activeEntries.at(-1)?.videoId === "video-1");
  };

  for (const standalone of [true, false]) {
    test(`${standalone ? "measured slide" : "viewer wrapper"}: late receipt preserves video element, source and playback position`, async () => {
      await mount({ standalone });
      await playing();
      const before = await page.evaluate(() => ({
        time: originalVideo.currentTime,
        source: originalVideo.currentSrc,
      }));
      await page.evaluate(() => {
        window.mediaEvents = [];
        for (const name of ["emptied", "loadstart", "pause", "seeking"])
          originalVideo.addEventListener(name, () =>
            mediaEvents.push({ name, time: originalVideo.currentTime }),
          );
        resolveRequest();
      });
      await wait(() =>
        bindings.some((binding) => binding.id === "00000000-0000-4000-8000-000000000001"),
      );
      const after = await page.evaluate(() => ({
        same: originalVideo === document.querySelector('[data-reels-persistent-player="true"]'),
        time: originalVideo.currentTime,
        source: originalVideo.currentSrc,
        events: mediaEvents,
      }));
      assert.equal(after.same, true);
      assert.equal(after.source, before.source);
      assert.ok(after.time >= before.time - 0.02, JSON.stringify({ before, after }));
      assert.deepEqual(
        after.events.filter((event) =>
          ["emptied", "loadstart", "pause", "seeking"].includes(event.name),
        ),
        [],
      );
    });
  }

  for (const standalone of [true, false]) {
    test(`${standalone ? "measured slide" : "viewer wrapper"}: manual pause survives late receipt and consent revocation`, async () => {
      await mount({ standalone });
      await playing();
      await page
        .locator('[data-reels-active="true"] [data-lectum-video-surface]')
        .evaluate((button) => button.click());
      await wait(() => originalVideo.paused);
      const before = await page.evaluate(() => {
        window.resumeEvents = [];
        for (const name of ["play", "playing", "seeking", "loadstart"])
          originalVideo.addEventListener(name, () => resumeEvents.push(name));
        return originalVideo.currentTime;
      });
      await page.evaluate(() => resolveRequest());
      await wait(() =>
        bindings.some((binding) => binding.id === "00000000-0000-4000-8000-000000000001"),
      );
      await page.evaluate(() => setScope(null));
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const after = await page.evaluate(() => ({
        paused: originalVideo.paused,
        time: originalVideo.currentTime,
        events: resumeEvents,
        same: originalVideo === document.querySelector('[data-reels-persistent-player="true"]'),
      }));
      assert.equal(after.same, true);
      assert.equal(after.paused, true);
      assert.ok(Math.abs(after.time - before) < 0.02, JSON.stringify({ before, after }));
      assert.deepEqual(after.events, []);
    });

    test(`${standalone ? "measured slide" : "viewer wrapper"}: initialTime restores once and late receipt does not seek back`, async () => {
      await mount({ standalone, initialTime: 0.5 });
      await playing();
      assert.ok(await page.evaluate(() => originalVideo.currentTime >= 0.5));
      await wait(() => originalVideo.currentTime > 0.8);
      const before = await page.evaluate(() => {
        window.seekEvents = [];
        originalVideo.addEventListener("seeking", () => seekEvents.push(originalVideo.currentTime));
        return originalVideo.currentTime;
      });
      await page.evaluate(() => resolveRequest());
      await wait(() =>
        bindings.some((binding) => binding.id === "00000000-0000-4000-8000-000000000001"),
      );
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const after = await page.evaluate(() => ({
        paused: originalVideo.paused,
        time: originalVideo.currentTime,
        seeks: seekEvents,
        same: originalVideo === document.querySelector('[data-reels-persistent-player="true"]'),
      }));
      assert.equal(after.same, true);
      assert.equal(after.paused, false);
      assert.ok(after.time >= before - 0.02, JSON.stringify({ before, after }));
      assert.deepEqual(after.seeks, []);
    });
  }

  test("viewer passes the player's late receipt through the real queue on next", async () => {
    await mount();
    await playing();
    await page.evaluate(() => resolveRequest());
    await wait(() =>
      bindings.some((binding) => binding.id === "00000000-0000-4000-8000-000000000001"),
    );
    assert.ok(
      await page.evaluate(() =>
        bindings.some(
          (binding) =>
            binding.id === "00000000-0000-4000-8000-000000000001" &&
            binding.video === originalVideo,
        ),
      ),
    );
    await next();
    assert.equal(await page.evaluate(() => passed[0]), receipt);
  });

  test("feed receipt reaches player and passage callback without a new issuance", async () => {
    await mount({ feed: true, existing });
    await playing();
    assert.equal(await page.evaluate(() => requests.length), 0);
    assert.ok(await page.evaluate((id) => bindings.some((binding) => binding.id === id), existing));
    await next();
    assert.equal(await page.evaluate(() => passed[0]), existing);
  });

  for (const role of ["paciente", "admin"]) {
    test(`${role} does not issue a professional receipt; next professional does`, async () => {
      await mount({ role });
      await playing();
      assert.equal(await page.evaluate(() => requests.length), 0);
      await next();
      await wait(() => requests.length === 1);
      assert.equal(await page.evaluate(() => requests[0].body.mediaId), "media-1");
      assert.equal(await page.evaluate(() => passed[0]), undefined);
    });
  }

  test("denied permission leaves playback functional without identity, receipt or watch requests", async () => {
    await mount({ denied: true });
    await playing();
    assert.deepEqual(
      await page.evaluate(() => ({
        identityReads,
        requests: requests.length,
        watches: watches.length,
      })),
      { identityReads: 0, requests: 0, watches: 0 },
    );
    await next();
    assert.equal(await page.evaluate(() => identityReads), 0);
    assert.equal(await page.evaluate(() => requests.length), 0);
    assert.deepEqual(analyticsRequests, []);
  });

  test("denied feed receipt cannot bind or send analytics while playback continues", async () => {
    await mount({ denied: true, feed: true, existing });
    await playing();
    assert.equal(await page.evaluate(() => identityReads), 0);
    assert.equal(await page.evaluate(() => requests.length), 0);
    assert.equal(await page.evaluate(() => bindings.some((binding) => binding.id)), false);
    await next();
    assert.equal(await page.evaluate(() => identityReads), 0);
    assert.equal(await page.evaluate(() => watches.length), 0);
    assert.deepEqual(analyticsRequests, []);
  });

  test("navigating before issuance rejects the old slide's late receipt", async () => {
    await mount();
    await playing();
    await next();
    await wait(() => requests.length === 2);
    assert.equal(await page.evaluate(() => requests[0].signal.aborted), true);
    await page.evaluate(() => resolveRequest(0));
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    assert.equal(
      await page.evaluate(() =>
        bindings.some((binding) => binding.id === "00000000-0000-4000-8000-000000000001"),
      ),
      false,
    );
    assert.equal(await page.evaluate(() => passed[0]), undefined);
    await page.evaluate(() => resolveRequest(1));
    await wait(() =>
      bindings.some((binding) => binding.id === "00000000-0000-4000-8000-000000000002"),
    );
    assert.equal(
      await page.evaluate(() => activeEntries.at(-1).distributionExposureId),
      "00000000-0000-4000-8000-000000000002",
    );
  });

  test("inactive measured slide does not issue or create identity", async () => {
    await mount({ standalone: true, active: false });
    assert.equal(await page.evaluate(() => identityReads), 0);
    assert.equal(await page.evaluate(() => requests.length), 0);
    assert.equal(await page.locator('[data-reels-persistent-player="true"]').count(), 0);
  });

  test("professional reply requests reply scope with null media id", async () => {
    await mount({ standalone: true, reply: true });
    await wait(() => requests.length === 1);
    assert.deepEqual(
      await page.evaluate(() => ({
        postId: requests[0].body.postId,
        replyId: requests[0].body.replyId,
        mediaId: requests[0].body.mediaId,
        allowed: requests[0].body.measurement_allowed,
      })),
      { postId: "post", replyId: "reply", mediaId: null, allowed: true },
    );
    await page.evaluate(() => resolveRequest());
    await wait(() => patches.some((patch) => patch.distribution_exposure_id));
    assert.equal(await page.evaluate(() => patches[0].distribution_exposure_id), receipt);
  });

  test("revocation rejects a pending receipt and creates no new identity on focus", async () => {
    await mount();
    await wait(() => requests.length === 1);
    await page.evaluate(() => {
      setScope(null);
      resolveRequest();
      window.readsAfterDenial = identityReads;
      window.dispatchEvent(new Event("focus"));
    });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    assert.equal(
      await page.evaluate(() => identityReads),
      await page.evaluate(() => readsAfterDenial),
    );
    assert.equal(await page.evaluate(() => requests[0].signal.aborted), true);
    assert.equal(await page.evaluate(() => bindings.some((binding) => binding.id)), false);
    await next();
    assert.equal(await page.evaluate(() => passed[0]), undefined);
  });
});
