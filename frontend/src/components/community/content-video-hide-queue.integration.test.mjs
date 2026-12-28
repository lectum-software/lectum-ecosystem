import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  createReelsPreferencesFixture,
  loadReelsPreferencesRuntime,
} from "../../../../backend/scripts/reels-preferences-fixture.mjs";
import { buildHideQueueHarness } from "./__tests__/content-video-hide-queue-harness.mjs";

// Run with Node --import tsx from backend (its tsconfig resolves backend source aliases).
// Requires NODE_ENV=test, a disposable JWT_SECRET_KEY, distribution flags, DATABASE_URL
// restricted by the fixture, PLAYWRIGHT_MODULE, and REELS_PREFERENCES_DB_TEST=true.
test("TASK486: actual menu -> HTTP/PG preferences -> actual source and queue", {
  skip: process.env.REELS_PREFERENCES_DB_TEST !== "true",
  timeout: 120000,
}, async (t) => {
  assert.ok(process.env.PLAYWRIGHT_MODULE);
  // Load backend through tsx before Tailwind registers its own module loader.
  await loadReelsPreferencesRuntime();
  const { script, css } = await buildHideQueueHarness();
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  // Compile only the two menu surfaces in memory; do not depend on or mutate
  // .next while the coordinating process runs its own build/checks.
  const frontend = createRequire(path.join(root, "package.json"));
  const postcss = createRequire(frontend.resolve("@tailwindcss/postcss"))("postcss");
  const tailwind = frontend("@tailwindcss/postcss");
  const from = path.join(root, "src/app/globals.css");
  const input = (await readFile(from, "utf8")).replace(
    '@import "tailwindcss";',
    '@import "tailwindcss" source(none);\n@source "../components/community/reply-menu-surface.tsx";\n@source "../components/content-preferences/content-preference-menu-items.tsx";',
  );
  const compiled = (await postcss([tailwind({ base: root })]).process(input, { from })).css;
  const output = path.resolve(root, "../.tmp/task486-hide-queue");
  await mkdir(output, { recursive: true });
  const snapshot = (page) =>
    page.evaluate(() => ({
      ids: state.items.map((item) => item.id),
      index: state.index,
      current: state.items[state.index],
      entries: state.source?.entries,
      exclusions: state.exclusions,
      error: state.error,
      open: state.open,
    }));
  const cases = [
    ["direct", "professional"],
    ["direct", "theme"],
    ["home", "professional"],
    ["home", "theme"],
    ["community", "theme"],
    ["failure", "professional"],
    ["presentation", "professional"],
  ];
  for (const [mode, kind] of cases) {
    await t.test(
      `${mode}/${kind}: hide-current preserves explicit navigation and filters only recommendations`,
      async (st) => {
        const fixture = await createReelsPreferencesFixture();
        st.after(() => fixture.close());
        const config = await fixture.prepare(mode, kind);
        fixture.app.get("/harness", (_req, res) =>
          res
            .type("html")
            .send(
              `<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${compiled}\n${css}\ndialog{width:100%;height:100%;max-width:100%;max-height:100%;margin:0;border:0;padding:16px}body{margin:0}</style><body><dialog data-reels-viewer><div id="root"></div></dialog><script>window.fixture=${JSON.stringify(config)};</script><script>${script}</script></body></html>`,
            ),
        );
        const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
        const errors = [];
        const outbound = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.route("**/*", (route) => {
          if (new URL(route.request().url()).origin === fixture.origin) return route.continue();
          outbound.push(route.request().url());
          return route.abort();
        });
        try {
          await page.goto(`${fixture.origin}/harness`);
          await page.waitForFunction(
            (mode) =>
              window.state?.items.length >= (mode === "community" ? 1 : 2) &&
              state.source?.authoritative &&
              !state.source.pending &&
              !state.loading,
            mode,
          );
          const before = await snapshot(page);
          assert.equal(before.error, false);
          const professional = before.current.author.id;
          const community = before.current.community?.id;
          if (mode === "direct") assert.deepEqual(new Set(before.ids), new Set(config.catalogIds));
          if (mode === "presentation") assert.equal(before.current.post_id, null);
          const trigger = page.getByRole("button", { name: "Opções do conteúdo", exact: true });
          await trigger.click();
          const menu = page.getByRole("menu");
          await menu.waitFor();
          assert.equal(
            await menu.evaluate((node) => !!node.closest("dialog[data-reels-viewer]")),
            true,
          );
          assert.equal(
            await menu.getByRole("menuitem", { name: "Não tenho interesse neste tema" }).count(),
            mode === "presentation" ? 0 : 1,
          );
          const choice = menu.getByRole("menuitem", {
            name:
              kind === "professional"
                ? "Não mostrar este profissional"
                : "Não tenho interesse neste tema",
          });
          await page.screenshot({ path: path.join(output, `${mode}-${kind}-before.png`) });
          const endpoint = `/api/private/account/content-preferences/hidden-${kind === "professional" ? "professionals" : "themes"}`;
          if (mode === "failure") {
            // Exercise an actual HTTP 401 from authentication, not a simulated success/failure.
            const rejectAuth = (route) => {
              const headers = { ...route.request().headers() };
              delete headers.authorization;
              return route.continue({ headers });
            };
            await page.route(`**${endpoint}`, rejectAuth);
            const failed = page.waitForResponse(
              (response) =>
                response.url().endsWith(endpoint) && response.request().method() === "PUT",
            );
            await choice.click();
            assert.equal((await failed).status(), 401);
            await page.getByRole("alert").filter({ hasText: "Não foi possível salvar" }).waitFor();
            const after = await snapshot(page);
            assert.deepEqual(after.ids, before.ids);
            assert.deepEqual(after.entries, before.entries);
            assert.deepEqual(after.exclusions, before.exclusions);
            assert.equal(after.current.id, before.current.id);
            assert.equal(after.open, true);
            assert.deepEqual(
              (await fixture.request(endpoint, null, "GET")).data.professionalIds,
              [],
            );
            await page.screenshot({ path: path.join(output, "failure-professional-error.png") });
            await page.unroute(`**${endpoint}`, rejectAuth);
          }
          const resumed = page.waitForResponse(
            (response) =>
              response.url().includes("/feed/distribution") &&
              response.request().postDataJSON()?.action === "resume",
          );
          await choice.click();
          await menu.waitFor({ state: "detached" });
          // Community-scoped theme exclusions intentionally do not change this
          // source. A normal focus refresh verifies server-side eligibility too.
          if (kind === "theme" && mode !== "home")
            await page.evaluate(() => window.dispatchEvent(new Event("focus")));
          const delivered = await (await resumed).json();
          assert.ok(["ready", "exhausted"].includes(delivered.status));
          if (kind === "professional")
            assert.ok(delivered.videos.every((video) => video.professionalId !== professional));
          else if (mode === "home")
            assert.ok(delivered.videos.every((video) => video.post?.community.id !== community));
          else assert.ok(delivered.videos.some((video) => video.post?.community.id === community));
          const hiddenId = kind === "professional" ? professional : community;
          const saved = (await fixture.request(endpoint, null, "GET")).data;
          assert.ok((saved.professionalIds ?? saved.communityIds).includes(hiddenId));
          await page.waitForFunction(
            ({ kind, hiddenId }) =>
              (kind === "professional"
                ? state.exclusions.professionalIds
                : state.exclusions.communityIds
              ).includes(hiddenId),
            { kind, hiddenId },
          );
          if (mode === "direct") {
            await page.waitForFunction(
              ({ kind }) => kind !== "professional" || state.source.entries.length === 1,
              { kind },
            );
            const after = await snapshot(page);
            assert.deepEqual(
              after.ids,
              before.ids,
              "Explicit post catalog must not be pruned by hide-current",
            );
            assert.equal(
              after.current.id,
              before.current.id,
              "No automatic skip of explicitly opened post",
            );
            if (kind === "theme")
              assert.ok(after.entries.length > 1, "Direct community theme stays eligible");
            for (const id of config.catalogIds) {
              await page.evaluate(
                (id) => window.select(state.items.findIndex((item) => item.id === id)),
                id,
              );
              await page.waitForFunction((id) => state.items[state.index]?.id === id, id);
            }
            const catalog = (
              await fixture.request(
                `/api/private/posts/${config.directEntry.postId}/content-videos`,
                null,
                "GET",
              )
            ).data;
            assert.deepEqual(
              new Set(catalog.data.map((item) => item.id)),
              new Set(config.catalogIds),
            );
          } else if (mode === "community") {
            const after = await snapshot(page);
            assert.deepEqual(after.ids, before.ids);
            assert.equal(after.current.id, before.current.id);
            assert.ok(after.entries.length > 0, "Direct community cannot hide itself");
          } else {
            await page.waitForFunction(
              ({ kind, hiddenId }) =>
                state.items.length > 0 &&
                state.items.every((item) =>
                  kind === "professional"
                    ? item.author.id !== hiddenId
                    : item.community?.id !== hiddenId,
                ),
              { kind, hiddenId },
            );
            const after = await snapshot(page);
            assert.ok(
              !after.ids.includes(before.current.id),
              "Hidden current recommendation must leave the queue",
            );
            assert.ok(!after.entries.some((entry) => entry.mediaUrl === before.current.media_url));
            const retained = before.entries.find(
              (entry) => entry.mediaUrl === after.current.media_url,
            );
            assert.ok(retained, "An existing eligible recommendation survives");
            assert.equal(
              after.current.distribution_exposure_id,
              retained.distributionExposureId,
              "Existing feed exposure is preserved",
            );
          }
          assert.equal((await snapshot(page)).error, false);
          await page.screenshot({ path: path.join(output, `${mode}-${kind}-after.png`) });
          assert.deepEqual(errors, []);
          // Host AdGuard injects requests even into an isolated Chrome profile. They
          // are aborted above, never allowed through and never part of the app API.
          assert.ok(
            outbound.every(
              (url) =>
                new URL(url).hostname === "local.adguard.org" || /\.(woff2?|ttf)(\?|$)/.test(url),
            ),
            "Unexpected external request (blocked)",
          );
          await fixture.assertUnchanged();
          assert.ok(
            fixture.requests.some(
              (req) => req.path.endsWith("/content-videos") && req.status === 200,
            ),
          );
          assert.ok(
            fixture.requests.some(
              (req) => req.path.endsWith("/feed/distribution") && req.status === 200,
            ),
          );
          if (mode === "failure")
            assert.ok(fixture.requests.some((req) => req.method === "PUT" && req.status === 401));
        } finally {
          await page.close();
        }
      },
    );
  }
  t.diagnostic(
    "Actual Header/MenuItems/ReplyMenuSurface + exclusions/actions + adaptive/source/queue; HTTP preferences/catalog/feed and PostgreSQL. Not full Next E2E or media playback.",
  );
});
