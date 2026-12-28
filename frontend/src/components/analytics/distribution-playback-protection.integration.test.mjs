import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

test("TASK489 actual browser playback ownership: pause, scroll, modal handoff and detach", {
  skip: !process.env.PLAYWRIGHT_MODULE,
  timeout: 60000,
}, async (t) => {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  t.diagnostic("isolated browser ready");
  await page.route("**/*", (route) => route.abort());
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const modules = {};
  for (const name of ["distribution-playback-protection", "distribution-playback-ownership"]) {
    modules[name] = ts.transpileModule(
      await readFile(new URL(`./${name}.ts`, import.meta.url), "utf8"),
      {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      },
    ).outputText;
  }
  await page.setContent(
    '<style>body{margin:0}video{display:block;width:320px;height:240px}dialog{padding:0;border:0}#spacer{height:1800px}</style><video id="inline" muted playsinline></video><div id="spacer"></div><dialog aria-modal="true"><video id="reels" muted playsinline></video></dialog>',
  );
  await page.evaluate(async (sources) => {
    const load = (source) =>
      import(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
    window.protection = await load(sources["distribution-playback-protection"]);
    const { createPlaybackOwnership } = await load(sources["distribution-playback-ownership"]);
    window.owner = createPlaybackOwnership((video) => {
      const binding = protection.protectDistributionPlayback("exposure", video);
      return () => binding.detach();
    });
    window.inline = document.querySelector("#inline");
    window.reels = document.querySelector("#reels");
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext("2d");
    window.stream = canvas.captureStream(10);
    window.paint = setInterval(() => {
      context.fillStyle = Date.now() % 2 ? "red" : "green";
      context.fillRect(0, 0, 320, 240);
    }, 50);
    inline.srcObject = stream;
    reels.srcObject = stream;
    window.detachInline = owner.attach(inline);
    void inline.play();
  }, modules);
  await page.waitForFunction(() => !inline.paused && inline.currentTime > 0);
  t.diagnostic("real captureStream playback started");
  assert.equal(
    await page.evaluate(() => protection.distributionPlaybackProtected("exposure")),
    true,
  );
  await page.evaluate(() => inline.pause());
  assert.equal(
    await page.evaluate(() => protection.distributionPlaybackProtected("exposure")),
    true,
    "pause preserves the active player",
  );
  await page.evaluate(async () => {
    document.querySelector("dialog").showModal();
    window.detachReels = owner.attach(reels);
    void reels.play();
  });
  await page.waitForFunction(() => !reels.paused && reels.currentTime > 0);
  t.diagnostic("reels handoff started");
  assert.equal(
    await page.evaluate(() => protection.distributionPlaybackProtected("exposure")),
    true,
  );
  await page.evaluate(() => {
    reels.pause();
    detachReels();
    document.querySelector("dialog").close();
  });
  assert.equal(
    await page.evaluate(() => protection.distributionPlaybackProtected("exposure")),
    true,
    "return to visible inline stays protected",
  );
  await page.evaluate(() => scrollTo(0, 1000));
  await page.waitForFunction(() => !protection.distributionPlaybackProtected("exposure"));
  t.diagnostic("scroll released protection");
  await page.evaluate(async () => {
    document.querySelector("dialog").showModal();
    window.detachReels = owner.attach(reels);
    void reels.play();
  });
  assert.equal(
    await page.evaluate(() => protection.distributionPlaybackProtected("exposure")),
    true,
  );
  await page.evaluate(() => {
    reels.pause();
    detachReels();
    document.querySelector("dialog").close();
  });
  await page.waitForFunction(() => !protection.distributionPlaybackProtected("exposure"));
  await page.evaluate(() => {
    detachInline();
    owner.dispose();
    clearInterval(paint);
    for (const track of stream.getTracks()) track.stop();
  });
  assert.equal(
    await page.evaluate(() => protection.distributionPlaybackProtected("exposure")),
    false,
  );
  assert.deepEqual(errors, []);
});
