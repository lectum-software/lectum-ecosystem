import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

test("real Chrome: visibility, playback, pause/unmute, handoff, scroll, return and revocation", {
  skip: !process.env.PLAYWRIGHT_MODULE,
  timeout: 60000,
}, async (t) => {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/*", (r) => r.abort());
  await page.route("http://127.0.0.1:3198/**", (r) =>
    r.fulfill({ contentType: "text/html", body: "<html><body></body></html>" }),
  );
  await page.goto("http://127.0.0.1:3198/");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const names = [
    "distribution-playback",
    "distribution-playback-ownership",
    "muse-video-measurement",
    "muse-video-observer",
  ];
  const modules = {};
  for (const name of names)
    modules[name] = ts.transpileModule(
      await readFile(new URL(`./${name}.ts`, import.meta.url), "utf8"),
      { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
    ).outputText;
  await page.setContent(
    '<style>body{margin:0}video{display:block;width:320px;height:240px}#space{height:2000px}dialog{padding:0}</style><video id="inline" muted playsinline></video><div id="space"></div><dialog aria-modal="true"><video id="fullscreen" muted playsinline></video></dialog>',
  );
  await page.evaluate(async (sources) => {
    const urls = {};
    for (const name of [
      "distribution-playback",
      "distribution-playback-ownership",
      "muse-video-measurement",
      "muse-video-observer",
    ]) {
      let code = sources[name];
      for (const [dependency, url] of Object.entries(urls))
        code = code.replaceAll(`"./${dependency}"`, `"${url}"`);
      urls[name] = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    }
    const { observeMuseVideo } = await import(urls["muse-video-observer"]);
    const { createPlaybackOwnership } = await import(urls["distribution-playback-ownership"]);
    window.receipts = [];
    window.allowed = true;
    window.owner = createPlaybackOwnership((video) =>
      observeMuseVideo({
        video,
        exposureId: "server-delivery",
        permitted: () => allowed,
        emit: (s) => receipts.push(s),
      }),
    );
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext("2d");
    window.paint = setInterval(() => {
      context.fillStyle = Date.now() % 2 ? "red" : "green";
      context.fillRect(0, 0, 320, 240);
    }, 40);
    const stream = canvas.captureStream(25);
    window.inline = document.querySelector("#inline");
    window.fullscreen = document.querySelector("#fullscreen");
    inline.srcObject = stream;
    fullscreen.srcObject = stream;
    window.detach = owner.attach(inline);
    await inline.play();
  }, modules);
  await page.waitForFunction(() => inline.currentTime > 0);
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    inline.pause();
    inline.muted = false;
  });
  const first = await page.evaluate(() => receipts.at(-1));
  assert.ok(first.visible_ms >= 1000);
  assert.ok(first.intervals.reduce((n, i) => n + i.endMs - i.startMs, 0) >= 1000);
  assert.ok(first.events.some((e) => e.kind === "pause"));
  assert.ok(first.events.some((e) => e.kind === "unmute"));
  await page.evaluate(async () => {
    document.querySelector("dialog").showModal();
    window.detachFullscreen = owner.attach(fullscreen);
    await fullscreen.play();
  });
  await page.waitForFunction(() => fullscreen.currentTime > 2.5);
  await page.evaluate(async () => {
    detachFullscreen();
    document.querySelector("dialog").close();
    await inline.play();
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForFunction(() => receipts.some((s) => s.closure === "scroll_pass"));
  const ids = await page.evaluate(() => [...new Set(receipts.map((s) => s.observation_id))]);
  assert.ok(
    ids.length >= 3,
    "handoffs split observations without creating extra server deliveries",
  );
  assert.equal(await page.evaluate(() => new Set(receipts.map((s) => s.exposure_id)).size), 1);
  await page.evaluate(() => {
    detach();
    window.scrollTo(0, 0);
    window.detach = owner.attach(inline);
  });
  await page.waitForTimeout(1300);
  const count = await page.evaluate(() => {
    allowed = false;
    return receipts.length;
  });
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => receipts.length), count);
  assert.ok(await page.evaluate(() => !inline.paused), "collection never controls reproduction");
  await page.evaluate(() => {
    detach();
    clearInterval(paint);
  });
  assert.deepEqual(errors, []);
});
