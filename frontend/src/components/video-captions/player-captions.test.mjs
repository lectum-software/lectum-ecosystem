import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, test } from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { compile } = require("tailwindcss");
const postcss = createRequire(require.resolve("@tailwindcss/postcss"))("postcss");
const globals = postcss.parse(
  readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8"),
);
const tokens = [];
globals.walkRules(":root", (rule) => {
  rule.walkDecls((declaration) => tokens.push(declaration.toString()));
});
const themePath = path.join(path.dirname(require.resolve("tailwindcss")), "../theme.css");
const { build } = await compile(
  `${readFileSync(themePath, "utf8")}\n:root { ${tokens.join(";")} }\n@theme { --color-media-background: var(--lectum-media-background); --color-media-foreground: var(--lectum-media-foreground); }\n@tailwind utilities;`,
);
const classes = ["./player-captions.tsx", "./caption-icon.tsx"].flatMap((file) =>
  [
    ...readFileSync(new URL(file, import.meta.url), "utf8").matchAll(/className="([^"]+)"/g),
  ].flatMap((match) => match[1].split(/\s+/)),
);
const styles = build([
  ...classes,
  "grid",
  "h-11",
  "w-11",
  "place-items-center",
  "p-0",
  "border-0",
  "text-media-foreground",
]);
const domRequire = createRequire(require.resolve("react-dom/client"));
const production = (name, file, resolver = require) =>
  readFileSync(path.join(path.dirname(resolver.resolve(name)), "cjs", file), "utf8");
const source = (file) =>
  ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    fileName: file,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
const modules = {
  react: production("react", "react.production.js"),
  "react/jsx-runtime": production("react", "react-jsx-runtime.production.js"),
  "react-dom": production("react-dom", "react-dom.production.js"),
  "react-dom/client": production("react-dom", "react-dom-client.production.js"),
  scheduler: production("scheduler", "scheduler.production.js", domRequire),
  "./caption-icon": source("./caption-icon.tsx"),
  "./directory-preference": source("./directory-preference.ts"),
  "./reels-preference": source("./reels-preference.ts"),
  player: source("./player-captions.tsx"),
};
const bundle = `
const factories = {${Object.entries(modules)
  .map(
    ([name, value]) => `${JSON.stringify(name)}: function(require, module, exports) {\n${value}\n}`,
  )
  .join(",")}}, cache = {};
function require(name) {
  if (cache[name]) return cache[name].exports;
  const module = cache[name] = {exports:{}};
  factories[name](require, module, module.exports);
  return module.exports;
}
const React = require("react"), root = require("react-dom/client").createRoot(document.querySelector("#root"));
const {PlayerCaptions} = require("player");
window.video = document.querySelector("video");
window.provider = video.addTextTrack("subtitles", "Provider", "pt");
provider.mode = "showing";
window.metadata = video.addTextTrack("metadata", "Metadata");
metadata.mode = "hidden";
window.mount = (options = {}) => root.render(React.createElement(PlayerCaptions, {
  videoRef:{current:video},
  captions:{asset_id:"test_asset",revision:1,reviewed:false,language:"pt",
    cues:[{start:0,end:20,text:"Uma dica é pensar no que fez você considerar a terapia neste momento da sua vida."}]},
  ...options
}));
window.unmount = () => root.render(null);
mount();
`;
let browser;

test("directory CC stays immersive-only and edit caption uses normal foreground", () => {
  for (const file of ["slide-details.tsx", "desktop-rail.tsx"]) {
    const source = readFileSync(
      new URL(`../../app/app/psychologists/view/components/${file}`, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(source, /DirectoryCaptionButton/);
  }
  const overlay = readFileSync(
    new URL(
      "../../app/app/psychologists/view/components/directory-player-overlay.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(overlay, /controlTarget=\{isUiHidden \? captionTarget : null\}/);
  const menu = readFileSync(new URL("./edit-menu-item.tsx", import.meta.url), "utf8");
  assert.match(menu, /text-foreground/);
  assert.doesNotMatch(menu, /text-muted/);
});

test("transcript sits outside the constrained video frame", () => {
  const source = readFileSync(
    new URL("../community/community-media-frame.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /className="w-full min-w-0" data-video-transcript-layout/);
  assert.match(source, /\{hasFooter \? footer : null\}\s*<\/div>\s*<ScopedTranscriptPanel/);
});
test("empty social preview has a definite initial height instead of a shrinking flex basis", () => {
  const source = readFileSync(
    new URL("../community/lectum-share-download-dialog.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /flex: 0 0 auto;/);
  assert.match(source, /height: max\(96px, min\(55svh,/);
  assert.doesNotMatch(source, /flex: 0 1 55dvh/);
});
test("feed cards disable transcripts without changing discussion or caption controls", () => {
  for (const file of [
    "../community/community-post-card.tsx",
    "../../app/app/community/[slug]/components/post-card.tsx",
  ]) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), "utf8"), /allowTranscript/);
  }
  const context = readFileSync(
    new URL("../community/content-video-context.tsx", import.meta.url),
    "utf8",
  );
  assert.match(context, /allowTranscript = false/);
  const discussion = readFileSync(
    new URL(
      "../../app/app/community/[slug]/post/[id]/components/replies-list.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(discussion, /<ContentVideoPost[^>]*allowTranscript/);
  assert.match(context, /TranscriptScope enabled=\{allowTranscript\}/);
  const transcript = readFileSync(new URL("./transcript.tsx", import.meta.url), "utf8");
  assert.match(transcript, /captions\?\.cues.length && \(scope\?\.enabled \|\| editable\)/);
  assert.match(transcript, /!hasCaptions && !hasPreferences/);
  assert.match(transcript, /!onOpen && !scope\?\.enabled/);
  assert.match(transcript, /\{editable && hasCaptions \?\s*(?:\(\s*)?<EditCaptionMenuItem/);
});
before(async () => {
  if (!process.env.PLAYWRIGHT_MODULE) return;
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  browser = await chromium.launch({ channel: "msedge", headless: true });
});
after(async () => browser?.close());

test("Reels caption choice survives video changes and reload without changing inline captions", {
  skip: !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE",
}, async () => {
  const page = await browser.newPage();
  try {
    await page.route("http://caption.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<video></video><div id="root"></div>',
      }),
    );
    const mountReel = async (key) => {
      await page.evaluate((key) => mount({ reels: true, key }), key);
    };
    const off = page.getByRole("button", { name: "Ativar legendas", exact: true });
    const on = page.getByRole("button", { name: "Desativar legendas", exact: true });
    await page.goto("http://caption.test/");
    await page.addScriptTag({ content: bundle });
    await mountReel("first");
    await on.click();
    await off.waitFor();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("lectum:reels-captions:v1")),
      "false",
    );
    await mountReel("next");
    await off.waitFor();
    await page.reload();
    await page.addScriptTag({ content: bundle });
    await mountReel("reopened");
    await off.waitFor();
    assert.equal(await page.locator("[data-lectum-captions]").count(), 0);
    await page.evaluate(() => mount({ key: "inline" }));
    await on.waitFor();
    await mountReel("again");
    await off.click();
    await on.waitFor();
    await page.reload();
    await page.addScriptTag({ content: bundle });
    await mountReel("enabled-again");
    await on.waitFor();
    // A denied storage API must not break the toggle or reset the next Reel.
    await page.evaluate(() => {
      Storage.prototype.getItem = () => {
        throw new Error("Storage denied");
      };
      Storage.prototype.setItem = () => {
        throw new Error("Storage denied");
      };
    });
    await on.click();
    await off.waitFor();
    await mountReel("no-storage-next");
    await off.waitFor();
  } finally {
    await page.close();
  }
});

for (const width of [390, 1440]) {
  test(`single caption renderer and CC placement at ${width}px`, {
    skip:
      !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE to an installed Playwright module",
  }, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      await page.route("http://caption.test/**", (route) => {
        const resource = new URL(route.request().url()).pathname;
        if (resource === "/clip.mp4")
          return route.fulfill({
            contentType: "video/mp4",
            body: readFileSync(
              new URL("../../../public/videos/verification-v1.mp4", import.meta.url),
            ),
          });
        if (resource === "/icons/close-caption.png")
          return route.fulfill({
            contentType: "image/png",
            body: readFileSync(new URL("../../../public/icons/close-caption.png", import.meta.url)),
          });
        return route.fulfill({
          contentType: "text/html",
          body: `
          <style>
          ${styles}
          body{margin:0;background:var(--lectum-muted)} #stage{position:relative;width:320px;height:570px;margin:20px}
          video{width:100%;height:100%;object-fit:cover}
          *{box-sizing:border-box} body{font-family:Arial,sans-serif}
          </style><div id="stage" data-lectum-caption-scope><video muted playsinline src="/clip.mp4"></video><div id="root" style="position:absolute;inset:0"></div></div>`,
        });
      });
      await page.goto("http://caption.test/");
      await page.addScriptTag({ content: bundle });
      await page.waitForFunction(() => video.readyState >= 2 && video.textTracks.length === 3);
      await page.evaluate(() => {
        video.currentTime = 1;
      });
      await page.locator("[data-lectum-captions]").waitFor();
      const typography = await page.locator("[data-lectum-captions]>span").evaluate((el) => {
        const style = getComputedStyle(el);
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = Array.from(range.getClientRects()).map((r) => ({
          top: r.top,
          bottom: r.bottom,
        }));
        return {
          display: style.display,
          lineHeight: parseFloat(style.lineHeight),
          fontSize: parseFloat(style.fontSize),
          fragments: el.getClientRects().length,
          lines,
        };
      });
      assert.equal(
        typography.display,
        "inline-block",
        "one continuous background, not cloned per line",
      );
      assert.equal(typography.fragments, 1);
      assert.ok(typography.lines.length > 1);
      assert.ok(typography.lineHeight >= typography.fontSize * 1.4);
      for (let i = 1; i < typography.lines.length; i++)
        assert.ok(
          typography.lines[i].top >= typography.lines[i - 1].bottom,
          "text lines never overlap",
        );
      const cc = page.getByRole("button", { name: "Desativar legendas" });
      const bounds = await cc.boundingBox();
      assert.equal(bounds.x, 284);
      assert.equal(bounds.y, 32);
      assert.equal(bounds.width, 44);
      assert.equal(bounds.height, 44);
      assert.deepEqual(await page.evaluate(() => Array.from(video.textTracks, (t) => t.mode)), [
        "disabled",
        "hidden",
        "hidden",
      ]);
      await page.evaluate(() => {
        window.late = video.addTextTrack("captions", "Late provider", "pt");
        late.mode = "showing";
        provider.mode = "showing";
      });
      await page.waitForFunction(() => late.mode === "disabled" && provider.mode === "disabled");
      const mask = await cc.locator("[data-caption-outline]").evaluate((el) => el.style.mask);
      assert.equal(await cc.locator("[data-caption-fill]").count(), 1);
      assert.equal(
        await cc
          .locator("[data-caption-fill]")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        await cc
          .locator("[data-caption-outline]")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
      );
      assert.equal(await cc.locator("[data-caption-letters]").count(), 0);
      assert.match(
        await cc
          .locator("[data-caption-fill]")
          .evaluate((el) => getComputedStyle(el).maskComposite),
        /^exclude/,
      );
      assert.match(
        await cc.locator("[data-caption-fill]").evaluate((el) => el.style.maskSize),
        /50% 40%/,
      );
      assert.match(
        await cc.locator("[data-caption-fill]").evaluate((el) => el.style.maskComposite),
        /intersect/,
      );
      await cc.evaluate((el) => {
        el.style.backgroundColor = "green";
      });
      const pixels = await page.evaluate(
        async (base64) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext("2d");
          context.drawImage(image, 0, 0);
          const rgba = context.getImageData(13, 17, 18, 10).data;
          let green = 0,
            white = 0,
            black = 0;
          for (let i = 0; i < rgba.length; i += 4) {
            if (rgba[i] < 30 && rgba[i + 1] > 120 && rgba[i + 2] < 30) green++;
            if (rgba[i] > 240 && rgba[i + 1] > 240 && rgba[i + 2] > 240) white++;
            if (rgba[i] < 30 && rgba[i + 1] < 30 && rgba[i + 2] < 30) black++;
          }
          const interior = [
            [15, 16],
            [28, 16],
            [15, 27],
            [28, 27],
          ].map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data));
          return { green, white, black, interior };
        },
        (await cc.screenshot()).toString("base64"),
      );
      assert.ok(pixels.green >= 4 && pixels.white > 10, JSON.stringify(pixels));
      assert.equal(pixels.black, 0, "CC letters reveal the background instead of painting black");
      assert.ok(
        pixels.interior.every(([r, g, b]) => r > 230 && g > 230 && b > 230),
        `Selected CC has no curved interior gaps: ${JSON.stringify(pixels.interior)}`,
      );
      await cc.evaluate((el) => {
        el.style.backgroundColor = "";
      });
      await cc.click();
      assert.equal(await page.locator("[data-caption-fill]").count(), 0);
      assert.equal(await page.locator("[data-caption-letters]").count(), 0);
      assert.equal(await page.locator("[data-lectum-captions]").count(), 0);
      assert.equal(
        await page
          .getByRole("button", { name: "Ativar legendas" })
          .locator("[data-caption-outline]")
          .evaluate((el) => el.style.mask),
        mask,
      );
      await page.evaluate(() => {
        provider.mode = "showing";
      });
      await page.waitForFunction(() => provider.mode === "disabled");
      await page.getByRole("button", { name: "Ativar legendas" }).click();
      await page.locator("[data-lectum-captions]").waitFor();
      await page.evaluate(() => video.dispatchEvent(new Event("webkitbeginfullscreen")));
      await page.waitForFunction(() => video.textTracks[2].mode === "showing");
      assert.equal(await page.locator("[data-lectum-captions]").count(), 0);
      await page.evaluate(() => mount());
      await page.waitForTimeout(100);
      assert.equal(
        await page.evaluate(() => video.textTracks[2].mode),
        "showing",
        "native fullscreen survives rerender",
      );
      await page.evaluate(() => video.dispatchEvent(new Event("webkitendfullscreen")));
      await page.locator("[data-lectum-captions]").waitFor();
      await page.evaluate(() => {
        const anchor = document.createElement("button");
        anchor.id = "instagram";
        anchor.setAttribute("aria-label", "Abrir prévia para redes sociais");
        anchor.style.cssText = "position:absolute;right:12px;top:12px;width:44px;height:44px";
        document.querySelector("#root").append(anchor);
      });
      await page.waitForFunction(
        () => document.querySelector("[aria-pressed]").style.top === "64px",
      );
      assert.equal((await cc.boundingBox()).y, 84);
      await page.evaluate(() => document.querySelector("#instagram").remove());
      await page.waitForFunction(
        () => document.querySelector("[aria-pressed]").style.top === "12px",
      );
      await page.evaluate(() => {
        document.querySelector("#stage").setAttribute("data-lectum-caption-scope", "");
        const header = document.createElement("button");
        header.id = "create";
        header.setAttribute("data-reels-create-post", "");
        header.style.cssText = "position:absolute;right:16px;top:16px;width:44px;height:44px";
        document.querySelector("#root").append(header);
      });
      await page.waitForFunction(
        () => document.querySelector("[aria-pressed]").style.top === "68px",
      );
      await page.evaluate(() => document.querySelector("#create").remove());
      await page.waitForFunction(
        () => document.querySelector("[aria-pressed]").style.top === "12px",
      );
      if (process.env.LECTUM_QA_SCREENSHOTS)
        await page.screenshot({
          path: path.join(process.env.LECTUM_QA_SCREENSHOTS, `caption-fix-${width}.png`),
        });
      await page.evaluate(() => {
        const overlay = document.createElement("div");
        overlay.setAttribute("data-lectum-video-bottom-overlay", "true");
        overlay.style.cssText = "position:absolute;bottom:0;height:120px;width:100%";
        document.querySelector("#root").append(overlay);
      });
      await page.waitForFunction(() =>
        document.querySelector("[data-lectum-captions]").style.bottom.includes("132px"),
      );
      const captionBounds = await page.locator("[data-lectum-captions]").boundingBox();
      const overlayBounds = await page.locator("[data-lectum-video-bottom-overlay]").boundingBox();
      assert.ok(captionBounds.y + captionBounds.height <= overlayBounds.y - 12);
      await page.evaluate(() => {
        document.querySelector("#stage").setAttribute("data-lectum-caption-directory", "");
        document.querySelector("[data-lectum-video-bottom-overlay]").style.height = "240px";
      });
      await page.waitForFunction(
        () => document.querySelector("[aria-pressed]").style.top === "76px",
      );
      await page.waitForFunction(() =>
        document.querySelector("[data-lectum-captions]").style.bottom.includes("252px"),
      );
      const raised = await page.locator("[data-lectum-captions]").boundingBox();
      const expanded = await page.locator("[data-lectum-video-bottom-overlay]").boundingBox();
      assert.ok(raised.y + raised.height <= expanded.y - 12);
      await page.evaluate(() => document.querySelector("#stage").requestFullscreen());
      assert.equal(
        await page.evaluate(() => video.textTracks[2].mode),
        "hidden",
        "page fullscreen keeps Lectum captions",
      );
      assert.equal(await page.locator("[data-lectum-captions]").count(), 1);
      await page.evaluate(() => document.exitFullscreen());
      await page.evaluate(() => {
        document.querySelector("[data-lectum-video-bottom-overlay]").remove();
        const controls = document.createElement("div");
        controls.dataset.lectumVideoPlayerControls = "true";
        controls.style.cssText =
          "position:absolute;bottom:0;height:90px;width:100%;display:flex;align-items:end;justify-content:end";
        const slot = document.createElement("span");
        slot.id = "cc-slot";
        const volume = document.createElement("button");
        volume.id = "volume";
        volume.textContent = "Volume";
        volume.style.cssText = "height:44px;width:44px";
        controls.append(slot, volume);
        document.querySelector("#root").append(controls);
        mount({ controlTarget: slot });
      });
      await page.locator("#cc-slot button").waitFor();
      assert.equal(await page.locator("button[aria-pressed]").count(), 1);
      const inlineCC = await page.locator("#cc-slot button").boundingBox();
      const volume = await page.locator("#volume").boundingBox();
      assert.ok(inlineCC.x + inlineCC.width <= volume.x);
      assert.equal(inlineCC.y, volume.y);
      await page.waitForFunction(() =>
        document.querySelector("[data-lectum-captions]").style.bottom.includes("102px"),
      );
      await page.locator("#cc-slot button").click();
      await page.locator("[data-lectum-captions]").waitFor({ state: "detached" });
      assert.equal(await page.locator("[data-lectum-captions]").count(), 0);
      await page.evaluate(() => mount());
      await page.getByRole("button", { name: "Ativar legendas" }).waitFor();
      await page.locator("#cc-slot button").waitFor({ state: "detached" });
      assert.equal(await page.locator("#cc-slot button").count(), 0);
      await page.evaluate(() => {
        video.muted = false;
        video.dispatchEvent(new Event("volumechange"));
        mount({ directory: true, controlTarget: document.querySelector("#cc-slot") });
      });
      await page.getByRole("button", { name: "Desativar legendas" }).waitFor();
      await page.locator("[data-lectum-captions]").waitFor();
      await page.getByRole("button", { name: "Desativar legendas" }).click();
      assert.equal(
        await page.evaluate(() => localStorage.getItem("lectum:directory-captions:v1")),
        "false",
      );
      await page.evaluate(() => mount({ directory: true }));
      await page.waitForFunction(() => !document.querySelector("button[aria-pressed]"));
      assert.equal(await page.locator("[data-lectum-captions]").count(), 0);
      await page.evaluate(() =>
        mount({
          directory: true,
          controlTarget: document.querySelector("#cc-slot"),
          controlHidden: true,
        }),
      );
      await page.locator("#cc-slot button").waitFor();
      assert.equal(await page.locator("#cc-slot button").isDisabled(), true);
      assert.equal(await page.locator("#cc-slot button").getAttribute("tabindex"), "-1");
      await page.evaluate(() => unmount());
      await page.waitForFunction(() => video.textTracks[2].mode === "disabled");
      await page.evaluate(() => {
        provider.mode = "showing";
      });
      await page.waitForTimeout(100);
      assert.equal(
        await page.evaluate(() => provider.mode),
        "showing",
        "listeners removed on unmount",
      );
    } finally {
      await page.close();
    }
  });
}
