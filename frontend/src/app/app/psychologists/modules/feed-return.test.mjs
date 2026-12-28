import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, test } from "node:test";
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
};
const sources = {
  hook: "../hooks/use-psychologists-feed-return.ts",
  scroll: "../../../../components/ui/use-feed-video-scroll.ts",
  "@/utils/psychologists-feed-return-memory":
    "../../../../utils/psychologists-feed-return-memory.ts",
  "./browser-storage": "../../../../utils/browser-storage.ts",
  "./safe-redirect": "../../../../utils/safe-redirect.ts",
  "../modules/feed-loop": "./feed-loop.ts",
  "../modules/feed-restore-scroll": "./feed-restore-scroll.ts",
};
for (const [name, relative] of Object.entries(sources))
  modules[name] = ts.transpileModule(readFileSync(new URL(relative, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
const factories = Object.entries(modules)
  .map(
    ([name, source]) => `${JSON.stringify(name)}: function(require,module,exports){\n${source}\n}`,
  )
  .join(",\n");
const harness = `
const factories = {${factories}}; const cache = {};
function require(name) { if(cache[name]) return cache[name].exports; const m = cache[name] = {exports:{}}; factories[name](require,m,m.exports); return m.exports; }
const React = require('react'); const {createRoot} = require('react-dom/client'); const {flushSync} = require('react-dom');
const {useFeedVideoScroll} = require('scroll');
const {usePsychologistsFeedReturn} = require('hook'); const memory = require('@/utils/psychologists-feed-return-memory');
let root; let props;
function Feed() {
  const [index,setIndex] = React.useState(() => {
    const saved = memory.readPsychologistsFeedReturnSnapshot(props.userId);
    return saved && memory.shouldRestorePsychologistsFeedReturnSnapshot(saved) ? saved.activeIndex : 0;
  }); const ref = React.useRef(null);
  const slides = require('../modules/feed-loop').buildPsychologistsFeedSlides(props.psychologists,props.cycleCount,props.canLoop);
  window.select = value => flushSync(() => setIndex(value)); window.selected = index;
  const shared = useFeedVideoScroll({index,count:slides.length,locked:false,onSelect:setIndex,slideAttribute:'data-psychologists-slide-index'});
  const attach = React.useCallback(node => { ref.current=node; shared.feedRef(node); }, [shared.feedRef]);
  usePsychologistsFeedReturn({...props, activeIndex:index, containerRef:ref, setIndex});
  return React.createElement('div', {ref:props.pooled ? attach : ref, onScroll:props.pooled ? shared.onScroll : undefined, style:{height:100,overflow:'auto',position:'relative'}},
    slides.map(({psychologist:item},i) => React.createElement('section', {key:item.id+':'+i, 'data-psychologists-slide-index':i, style:{height:100}}, item.id)));
}
window.mount = (options = {}) => {
  props = {userId:'one',psychologists:['a','b','c','d'].map(id=>({id})),cycleCount:3,canLoop:true,pooled:true,
    hasNextPage:false,fetching:false,fetchNextPage:async()=>{window.fetches++},suspended:false,...options};
  root = createRoot(document.getElementById('root')); flushSync(()=>root.render(React.createElement(Feed)));
};
window.update = options => { props = {...props,...options}; flushSync(()=>root.render(React.createElement(Feed))); };
window.leave = () => flushSync(()=>root.unmount()); window.fetches = 0;
window.saved = () => memory.readPsychologistsFeedReturnSnapshot();
`;
let browser;
before(async () => {
  if (!process.env.PLAYWRIGHT_MODULE) return;
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
  browser = await chromium.launch({ channel: "chrome", headless: true });
});
after(async () => browser?.close());
const browserCase = (name, run) =>
  test(name, {
    skip:
      !process.env.PLAYWRIGHT_MODULE && "Set PLAYWRIGHT_MODULE for mounted React navigation tests",
  }, async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("http://lectum.test/**", (route) =>
      route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }),
    );
    await page.goto("http://lectum.test/psicologos");
    await page.addScriptTag({ content: harness });
    try {
      await run(page);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
browserCase(
  "Psychologists -> Home -> community -> Psychologists restores selection repeatedly",
  async (page) => {
    await page.evaluate(() => {
      mount();
      select(2);
      leave();
      history.pushState({}, "", "/");
      history.pushState({}, "", "/comunidades/teste");
      history.pushState({}, "", "/psicologos");
      mount();
    });
    assert.equal(await page.evaluate(() => selected), 2);
    await page.waitForFunction(() => document.querySelector("#root > div").scrollTop === 200);
    assert.equal(await page.evaluate(() => saved().psychologistId), "c");
    await page.evaluate(() => {
      select(3);
      leave();
      history.pushState({}, "", "/");
      history.pushState({}, "", "/psicologos");
      mount();
    });
    assert.equal(await page.evaluate(() => selected), 3);
  },
);
browserCase("restoration waits for later pages instead of discarding the anchor", async (page) => {
  await page.evaluate(() => {
    mount();
    select(3);
    leave();
    mount({ psychologists: [{ id: "a" }], hasNextPage: true, canLoop: false });
  });
  assert.equal(await page.evaluate(() => fetches), 1);
  assert.equal(await page.evaluate(() => saved().psychologistId), "d");
  await page.evaluate(() =>
    update({ psychologists: ["a", "b", "c", "d"].map((id) => ({ id })), hasNextPage: false }),
  );
  assert.equal(await page.evaluate(() => selected), 3);
});
browserCase("restores by ID after API order changes, with real legacy scroll", async (page) => {
  await page.evaluate(() => {
    mount();
    select(2);
    leave();
    mount({ pooled: false, psychologists: ["c", "a", "b"].map((id) => ({ id })) });
  });
  assert.equal(await page.evaluate(() => selected), 0);
  await page.evaluate(() => {
    select(2);
    leave();
    mount({ pooled: false });
  });
  assert.equal(await page.evaluate(() => selected), 1);
  assert.equal(await page.evaluate(() => document.querySelector("#root > div").scrollTop), 100);
});
browserCase(
  "another user, different filters and removed anchor safely start at zero",
  async (page) => {
    await page.evaluate(() => {
      mount();
      select(2);
      leave();
      mount({ userId: "two" });
    });
    assert.equal(await page.evaluate(() => selected), 0);
    await page.evaluate(() => {
      select(2);
      leave();
      history.pushState({}, "", "/psicologos?search=Ana");
      mount({ userId: "two" });
    });
    assert.equal(await page.evaluate(() => selected), 0);
    await page.evaluate(() => {
      select(2);
      leave();
      mount({ userId: "two", psychologists: [{ id: "a" }, { id: "b" }] });
    });
    assert.equal(await page.evaluate(() => selected), 0);
  },
);

browserCase(
  "virtual loop index survives return without deleting earlier professionals",
  async (page) => {
    await page.evaluate(() => {
      mount();
      select(6);
      leave();
      history.pushState({}, "", "/");
      history.pushState({}, "", "/psicologos");
      mount();
    });
    assert.equal(await page.evaluate(() => selected), 6);
    await page.waitForFunction(() => document.querySelector("#root > div").scrollTop === 600);
    assert.equal(await page.locator("section").count(), 12);
  },
);
browserCase("loading and filter previews cannot overwrite saved position", async (page) => {
  await page.evaluate(() => {
    mount();
    select(2);
    leave();
    mount({ psychologists: [], suspended: true });
  });
  assert.equal(await page.evaluate(() => saved().psychologistId), "c");
  await page.evaluate(() =>
    update({ psychologists: ["a", "b", "c", "d"].map((id) => ({ id })), suspended: false }),
  );
  assert.equal(await page.evaluate(() => selected), 2);
  await page.evaluate(() => update({ psychologists: [{ id: "preview" }], suspended: true }));
  assert.equal(await page.evaluate(() => saved().psychologistId), "c");
});
