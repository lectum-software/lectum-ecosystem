import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const root = new URL("../../", import.meta.url);
const source = (path) => readFileSync(new URL(path, root), "utf8");
function load(path, dependencies, globals = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(source(path), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    {
      exports,
      require: (name) => {
        assert.ok(Object.hasOwn(dependencies, name), `unexpected dependency: ${name}`);
        return dependencies[name];
      },
      ...globals,
    },
  );
  return exports;
}

function browser() {
  let token = null;
  let user = null;
  let writes = 0;
  const storage = () => {
    const values = new Map();
    return {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => {
        writes++;
        values.set(key, value);
      },
      removeItem: (key) => values.delete(key),
    };
  };
  const window = { localStorage: storage(), sessionStorage: storage(), dispatchEvent() {} };
  const storageApi = load("utils/browser-storage.ts", {}, { window });
  const policy = load("components/privacy/policy.ts", {});
  const choice = load(
    "components/privacy/use-choice.ts",
    {
      react: {},
      "@/utils/browser-storage": storageApi,
      "./attribution-client": { browserAttribution: { revoke() {} } },
      "./policy": policy,
    },
    { window, Event },
  );
  const gate = load("components/privacy/internal-measurement.ts", {
    "@/hooks/cookies/token": { getToken: () => token },
    "@/store": { store: { getState: () => ({ user }) } },
    "./use-choice": choice,
  });
  const identity = load(
    "components/analytics/storage.ts",
    {
      "@/utils/browser-storage": storageApi,
      "@/utils/analytics-session": { ANALYTICS_SESSION_ID_KEY: "test-session" },
    },
    { crypto },
  );
  return {
    gate,
    identity,
    writes: () => writes,
    account(id) {
      token = id ? "session" : null;
      user = id ? { id } : null;
    },
    pendingAccount() {
      token = "session";
      user = null;
    },
    choose(id, allowed) {
      choice.persistPrivacyChoice(id, allowed);
    },
  };
}

// Execute the actual callback bodies, with UI dependencies replaced at the boundary.
function callback(path, name, globals) {
  const text = source(path);
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let body;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(file) === name) {
      body = node.initializer.arguments[0].getText(file);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  assert.ok(body, name);
  return vm.runInNewContext(
    ts.transpileModule(`(${body})`, {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText,
    globals,
  );
}

const callers = [
  [
    "app/app/psychologists/hooks/use-psychologists-directory.tsx",
    "trackPresentationVideoAction",
    ["psychologist_video_profile_access", "professional"],
  ],
  [
    "app/app/psychologists/hooks/use-psychologists-directory.tsx",
    "trackDirectoryFilterSearch",
    [{}],
  ],
  ["app/app/psychologist/[id]/psychologist-profile.tsx", "trackProfileTabOpen", ["publicacoes"]],
  ["components/analytics/page-view-tracker.tsx", "trackPwaAction", ["pwa_installed"]],
];

for (const [path, name, args] of callers) {
  test(`${name}: guest/account refusal creates no identity; valid consent preserves events`, () => {
    for (const account of [null, "account"]) {
      const f = browser();
      f.account(account);
      const events = [];
      const mutateAsync = async (event) => {
        events.push(event);
      };
      const fn = callback(path, name, {
        ...f.gate,
        ...f.identity,
        currentAnalyticsPath: () => "/psicologos",
        getDisplayMode: () => "browser",
        buildDirectoryFilterSearchTrackingItems: () => [{ targetId: "topic", targetType: "theme" }],
        importantActionTracking: { mutateAsync },
        trackImportantAction: mutateAsync,
        isAdminViewAsActive: () => false,
        isReadOnly: false,
        loadedProfileId: "professional",
        id: "professional",
        currentUser: account ? { id: account } : null,
        pathname: "/app",
      });
      let before = f.writes();
      fn(...args);
      assert.equal(f.writes(), before);
      assert.equal(events.length, 0);
      f.choose(account, false);
      before = f.writes();
      fn(...args);
      assert.equal(f.writes(), before);
      assert.equal(events.length, 0);
      f.choose(account, true);
      fn(...args);
      assert.equal(events.length, 1);
      assert.equal(events[0].measurement_allowed, true);
      assert.ok(events[0].visitor_id && events[0].session_id);
      f.choose(account, false);
      before = f.writes();
      fn(...args);
      assert.equal(events.length, 1);
      assert.equal(f.writes(), before);
      f.choose(null, true);
      f.pendingAccount();
      before = f.writes();
      fn(...args);
      assert.equal(events.length, 1, "pending account cannot borrow guest consent");
      assert.equal(f.writes(), before);
    }
  });
}

test("refused measurement leaves directory navigation, filters and profile tabs functional", () => {
  const f = browser();
  f.choose(null, false);
  const trackingGlobals = {
    ...f.gate,
    ...f.identity,
    currentAnalyticsPath: () => "/psicologos",
    buildDirectoryFilterSearchTrackingItems: () => [{ targetId: "topic", targetType: "theme" }],
    importantActionTracking: { mutateAsync: () => assert.fail("refused action sent") },
  };
  const trackingPath = "app/app/psychologists/hooks/use-psychologists-directory.tsx";
  const navigations = [];
  const router = {
    push: (url) => navigations.push(url),
    replace: (url) => navigations.push(url),
  };
  const path = "app/app/psychologists/hooks/use-psychologists-navigation.ts";
  callback(path, "navigateToPublicPsychologistProfile", {
    router,
    rememberCurrentFeedReturn() {},
    directory: { featuredPsychologistId: null },
    trackPresentationVideoAction: callback(
      trackingPath,
      "trackPresentationVideoAction",
      trackingGlobals,
    ),
  })("professional", { preventDefault() {}, stopPropagation() {} });
  callback(path, "applyFilterValues", {
    router,
    normalizeFormValues: (value) => value,
    preserveDirectoryExperiment: (value) => value,
    buildFiltersParams: () => new URLSearchParams({ tema: "topic" }),
    window: { location: { search: "" } },
    trackDirectoryFilterSearch: callback(
      trackingPath,
      "trackDirectoryFilterSearch",
      trackingGlobals,
    ),
  })({});
  assert.deepEqual(navigations, ["/psicologos/professional", "/psicologos?tema=topic"]);
  const params = new URLSearchParams({ postsPage: "2", reviewsPage: "3" });
  callback("app/app/psychologist/[id]/psychologist-profile.tsx", "setActiveTab", {
    activeTab: "geral",
    setPendingScrollTab() {},
    updateProfileSearchParams: (update) => update(params),
  })("avaliacoes");
  assert.equal(params.toString(), "tab=depoimentos");
});

test("action transport rechecks consent and never upgrades missing/negative permission", async () => {
  const f = browser();
  const sent = [];
  const api = load("api/req/analytics/index.ts", {
    "@/api/auth-cookie": {},
    "@/api/generator": { callEndpoint: (value) => value },
    "@/api/handle": {
      handleReq: async (value) => {
        sent.push(value);
        return { tracked: true };
      },
    },
    "@/components/privacy/internal-measurement": f.gate,
    "@/hooks/cookies/token": {},
    "@/utils/public-asset-sources": {},
  });
  for (const account of [null, "account"]) {
    f.account(account);
    const body = {
      measurement_allowed: true,
      action_type: "whatsapp_click",
      visitor_id: "visitor",
      session_id: "session",
    };
    f.choose(account, false);
    assert.equal((await api.trackImportantAction(body)).tracked, false);
    f.choose(account, true);
    for (const value of [false, undefined])
      assert.equal(
        (await api.trackImportantAction({ ...body, measurement_allowed: value })).tracked,
        false,
      );
    assert.equal((await api.trackImportantAction(body)).tracked, true);
    f.choose(account, false);
    assert.equal((await api.trackImportantAction(body)).tracked, false);
  }
  assert.equal(sent.length, 2);
  assert.ok(sent.every((request) => request.body.measurement_allowed === true));
});
