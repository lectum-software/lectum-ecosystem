import assert from "node:assert/strict";
import { test } from "node:test";
import { captureEnabled, classifyTraffic, readCapture, safePath } from "./policy";

test("capture defaults off, strips sensitive paths and classifies without storing raw signals", () => {
  assert.equal(captureEnabled({}), false);
  assert.equal(readCapture('{"event_id":"anything"}'), null);
  assert.equal(safePath("/?email=private@example.invalid"), "/");
  assert.equal(safePath("/patient/private-person"), null);
  assert.equal(safePath("/psicologos/professional-id?secret=value"), "/psicologos/:id");
  assert.equal(classifyTraffic("Googlebot", false, { NODE_ENV: "production" }), "known_bot");
  assert.equal(
    classifyTraffic("ordinary-browser", false, { NODE_ENV: "production" }),
    "unclassified",
  );
  assert.equal(classifyTraffic("ordinary-browser", true, { NODE_ENV: "production" }), "internal");
  assert.equal(classifyTraffic("ordinary-browser", false, { NODE_ENV: "development" }), "test");
});
