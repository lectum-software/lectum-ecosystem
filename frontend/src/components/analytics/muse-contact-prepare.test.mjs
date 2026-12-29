import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareContactPayload } from "./muse-contact-prepare.ts";
import { observeMuseEntry, readMuseEntry } from "./muse-entry.ts";

test("revocation during ticket request discards payload instead of submitting old permission", async () => {
  let allowed = true;
  let resolve;
  const pending = new Promise((r) => (resolve = r));
  const result = prepareContactPayload(
    { raw: '{"event_id":"fixture"}', guest: "receipt" },
    { allowed: () => allowed, guest: () => "receipt", issue: () => pending, now: () => 10 },
  );
  allowed = false;
  resolve({ ticket_id: "server-ticket", expires_at: new Date(100).toISOString(), smoke: false });
  assert.equal(await result, null);
});
test("guest change, expired ticket and denied permission never leave a pending payload", async () => {
  const ports = {
    allowed: () => true,
    guest: () => "new",
    issue: async () => ({
      ticket_id: "server",
      expires_at: new Date(100).toISOString(),
      smoke: true,
    }),
    now: () => 10,
  };
  assert.equal(await prepareContactPayload({ raw: "{}", guest: "old" }, ports), null);
  assert.equal(
    await prepareContactPayload({ raw: "{}", guest: "new" }, { ...ports, now: () => 100 }),
    null,
  );
  assert.equal(
    await prepareContactPayload(
      { raw: "{}", guest: "new" },
      {
        ...ports,
        allowed: () => false,
        issue: () => {
          throw Error("must not send");
        },
      },
    ),
    null,
  );
  const ready = await prepareContactPayload({ raw: '{"event_id":"fixed"}', guest: "new" }, ports);
  assert.equal(ready.smoke, true);
  assert.equal(JSON.parse(ready.raw).event_id, "fixed");
});
test("denial deletes entry cache including previously observed click-ID booleans", () => {
  const values = new Map();
  const storage = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
  observeMuseEntry(storage, "s", "?gclid=private", true, true);
  assert.ok(readMuseEntry(storage, "s"));
  observeMuseEntry(storage, "s", "", false, false);
  assert.equal(values.size, 0);
});

test("real directory transport suppresses distribution and Google for server-issued smoke", async () => {
  const { readFileSync } = await import("node:fs");
  const { runInNewContext } = await import("node:vm");
  const { default: ts } = await import("typescript");
  const calls = { distribution: 0, google: 0, payload: null };
  const modules = {
    "@/api/generator": {
      callEndpoint: (value) => {
        calls.payload = value;
        return value;
      },
    },
    "@/api/handle": {
      handleReq: async () => ({ whatsapp_url: "https://example.invalid", muse_smoke: true }),
    },
    "@/components/analytics/distribution-contact-binding": {
      prepareDistributionContact: async () => {
        calls.distribution++;
        return {};
      },
    },
    "@/components/analytics/google-runtime": {
      googleActionScope: () => "scope",
      trackGoogleEvent: () => {
        calls.google++;
      },
    },
    "@/components/analytics/muse-contact-ticket": {
      prepareMuseContact: async () => ({ raw: "server-ticket", guest: "receipt", smoke: true }),
    },
    "@/components/privacy/internal-measurement": {
      internalMeasurementConsentScope: () => "scope",
      hasInternalMeasurementConsent: () => true,
    },
    "@/components/analytics/storage": {
      getOrCreateAnalyticsIdentity: () => ({ visitorId: "fixture" }),
    },
    "@/utils/navigation-history": { getProfileViewNavigationOrigin: () => null },
  };
  const exports = {};
  const source = readFileSync(new URL("../../api/req/directory/index.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  runInNewContext(code, {
    exports,
    require: (name) => {
      assert.ok(modules[name], name);
      return modules[name];
    },
  });
  const result = await exports.createDirectoryPsychologistContactClick(
    "fixture-professional",
    true,
  );
  assert.equal(result.muse_smoke, true);
  assert.equal(calls.google, 0);
  assert.equal(calls.distribution, 0);
  assert.equal(calls.payload.body.muse_snapshot, "server-ticket");
});
