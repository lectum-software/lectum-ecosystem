import assert from "node:assert/strict";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createHarness } from "./content-video-browser-harness.mjs";

const require = createRequire(import.meta.url);
const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const output = new URL("../../../../.tmp/task486-reels/", import.meta.url);

describe("reels preferences in the existing dialog", {
  skip: !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE",
}, () => {
  let browser, css, icons;
  before(async () => {
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
    const backend = createRequire(new URL("../../../../backend/package.json", import.meta.url));
    const { build } = createRequire(backend.resolve("tsx"))("esbuild");
    const bundle = await build({
      stdin: {
        contents:
          'export {ChevronDown,ChevronLeft,ChevronUp,Ellipsis,Plus,ArrowUp,Bookmark,MessageCircle,Play,Share2,VolumeX,CircleMinus,EyeOff,Loader2,SlidersHorizontal} from "lucide-react";',
        resolveDir: fileURLToPath(new URL("../../../", import.meta.url)),
      },
      bundle: true,
      write: false,
      platform: "browser",
      format: "cjs",
      external: ["react"],
    });
    icons = bundle.outputFiles[0].text;
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const cssRoot = new URL("../../../.next/static/css/", import.meta.url);
    const compiled = await readdir(cssRoot);
    css = (
      await Promise.all(
        compiled
          .filter((name) => name.endsWith(".css"))
          .map((name) => readFile(new URL(name, cssRoot), "utf8")),
      )
    ).join("\n");
    css += await read("./content-video-viewer.module.css");
    css += await read("./content-video-controls.module.css");
    await mkdir(output, { recursive: true });
  });
  after(async () => browser?.close());

  for (const kind of ["reply", "post", "presentation"]) {
    for (const width of [320, 390, 1440]) {
      test(`${kind}: preferences pause, focus, failure and layout at ${width}px`, async () => {
        const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: true });
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.route("**/*", (route) => route.abort());
        try {
          await page.setContent(`<style>${css}
            body{margin:0} #root{height:100%}
            [data-surface]{position:absolute;inset:0;width:100%;height:100%}
          </style><dialog class="dialog modal" data-reels-viewer><div id="root"></div></dialog>`);
          await page.addScriptTag({
            content: createHarness(false, false, { "lucide-react": icons }),
          });
          await page.evaluate((kind) => {
            document.querySelector("dialog").showModal();
            window.presentation = kind === "presentation";
            window.itemOverrides =
              kind === "reply"
                ? { reply_id: "reply", responding_to: { id: "p", content: "Original post" } }
                : kind === "presentation"
                  ? { post_id: null, community: undefined }
                  : {};
            mount(false);
            mediaEvent("loadedmetadata");
          }, kind);
          await page.waitForFunction(() => !snapshot().paused);
          if (width === 390) {
            await page.evaluate(() => {
              const video = document.querySelector("video");
              Object.defineProperty(video, "readyState", { configurable: true, get: () => 4 });
              window.measured = new playbackTools.DistributionPlaybackAccumulator();
              window.stopMeasurement = playbackTools.observeDistributionPlayback({
                video,
                permitted: () => true,
                accumulator: measured,
                onSnapshot: () => {},
              });
              window.playheadTimer = setInterval(() => {
                if (!video.paused) video.currentTime += 0.05;
              }, 50);
            });
            await page.waitForFunction(() => measured.snapshot().length > 0);
          }
          const trigger = page.getByRole("button", { name: "Opções do conteúdo", exact: true });
          await page.locator("video").evaluate((video) => {
            video.currentTime = 12;
          });
          await trigger.tap();
          await page.waitForFunction(() => panelOpen && snapshot().paused);
          const pausedAt = await page.locator("video").evaluate((video) => video.currentTime);
          assert.ok(pausedAt >= 12);
          const menu = page.getByRole("menu");
          await menu.waitFor();
          if (width === 390) {
            const measured = await page.evaluate(() => window.measured.snapshot());
            await page.waitForTimeout(600);
            assert.deepEqual(await page.evaluate(() => window.measured.snapshot()), measured);
            await page.evaluate(() => {
              clearInterval(playheadTimer);
              stopMeasurement();
            });
          }
          assert.equal(
            await menu.evaluate((node) =>
              node.closest("dialog")?.hasAttribute("data-reels-viewer"),
            ),
            true,
          );
          const items = menu.getByRole("menuitem");
          assert.equal(await items.count(), kind === "presentation" ? 2 : 3);
          await page.waitForFunction(
            () => document.activeElement?.getAttribute("role") === "menuitem",
          );
          const before = await page.evaluate(() => snapshot().attempts.length);
          await page.keyboard.press("ArrowDown");
          assert.equal(
            await items.nth(1).evaluate((node) => node === document.activeElement),
            true,
          );
          await page.keyboard.press("ArrowUp");
          await page.evaluate(() => {
            mediaEvent("canplay");
            mediaEvent("ended");
          });
          assert.deepEqual(
            await page.evaluate(() => [nextCalls, previousCalls, snapshot().attempts.length]),
            [0, 0, before],
          );
          assert.equal(
            await page.locator("video").evaluate((video) => video.currentTime),
            pausedAt,
          );
          const bounds = await menu.boundingBox();
          assert.ok(
            bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= 844,
          );
          const buttons = await page.locator(".top button").evaluateAll((nodes) =>
            nodes.map((node) => {
              const rect = node.getBoundingClientRect();
              return {
                x: rect.x,
                right: rect.right,
                width: rect.width,
                height: rect.height,
                scroll: node.scrollWidth,
                client: node.clientWidth,
              };
            }),
          );
          for (const [index, rect] of buttons.entries()) {
            assert.ok(rect.x >= 0 && rect.right <= width && rect.height >= 44);
            assert.ok(rect.scroll <= rect.client, "header text must fit");
            if (index)
              assert.ok(rect.x >= buttons[index - 1].right, "header controls must not overlap");
          }
          await page.screenshot({
            path: fileURLToPath(new URL(`${kind}-${width}.png`, output)),
          });
          await page.keyboard.press("Escape");
          await page.waitForFunction(() => !panelOpen && !snapshot().paused);
          assert.equal(await trigger.evaluate((node) => node === document.activeElement), true);
          assert.equal(await menu.count(), 0);

          // A user pause remains a pause, including late media readiness events.
          await page.evaluate(() => surface());
          await trigger.click();
          await page.waitForFunction(() => panelOpen);
          await page.keyboard.press("Tab");
          await page.waitForFunction(() => !panelOpen);
          await page.evaluate(() => mediaEvent("canplay"));
          assert.equal(await page.evaluate(() => snapshot().paused), true);

          await trigger.click();
          await page
            .getByRole("button", { name: "Fechar menu de ações" })
            .click({ position: { x: 8, y: 400 } });
          await page.waitForFunction(() => !panelOpen);
          assert.equal(await page.evaluate(() => snapshot().paused), true);
          assert.equal(await trigger.evaluate((node) => node === document.activeElement), true);

          await trigger.click();
          await page.evaluate(() => {
            window.preferenceFailure = true;
          });
          await items.first().click();
          await page.getByRole("alert").waitFor();
          assert.equal(await menu.count(), 1);
          assert.deepEqual(await page.evaluate(() => preferenceWrites), []);
          assert.equal(await page.evaluate(() => snapshot().paused), true);
          await page.evaluate(() => {
            window.preferenceFailure = false;
          });
          await items.first().click();
          await page.waitForFunction(() => !panelOpen);
          assert.deepEqual(await page.evaluate(() => preferenceWrites), [
            { kind: "professional", id: "a", hidden: true },
          ]);
          assert.equal(await page.evaluate(() => snapshot().paused), true);
          if (kind !== "presentation") {
            await trigger.click();
            await menu.getByRole("menuitem", { name: "Não tenho interesse neste tema" }).click();
            await page.waitForFunction(() => !panelOpen);
            assert.deepEqual(await page.evaluate(() => preferenceWrites.at(-1)), {
              kind: "theme",
              id: "theme",
              hidden: true,
            });
          }
          await page.evaluate((kind) => {
            window.itemOverrides = {
              ...window.itemOverrides,
              author: {
                id: "viewer",
                name: "Own content",
                role: kind === "presentation" ? "psicologo" : "paciente",
              },
            };
            activate(true);
          }, kind);
          if (kind === "presentation") assert.equal(await trigger.count(), 0);
          else {
            await trigger.click();
            assert.equal(
              await menu.getByRole("menuitem", { name: "Não mostrar este profissional" }).count(),
              0,
            );
            assert.equal(
              await menu.getByRole("menuitem", { name: "Não tenho interesse neste tema" }).count(),
              1,
            );
          }
          assert.deepEqual(errors, []);
        } finally {
          await page.close();
        }
      });
    }
  }
});
