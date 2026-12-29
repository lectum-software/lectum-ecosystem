import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { authenticate, requireDomain } from "./auth";
import { pageSchema, parse, validateSince } from "./validator";

const sample = "muse-unit-test-only-not-a-real-credential";
const config = {
  MUSE_READ_ENABLED: "true",
  MUSE_CONTENT_TOKEN_HASH: createHash("sha256").update(sample).digest("hex"),
  MUSE_CONTENT_KEY_ID: "unit-content",
};
test("integration authentication is disabled by default, domain isolated and revocable", () => {
  assert.throws(() => authenticate(`Bearer ${sample}`, {}));
  assert.throws(() => authenticate(undefined, config));
  assert.throws(() => authenticate("Bearer invalid", config));
  const p = authenticate(`Bearer ${sample}`, config);
  assert.equal(p.domain, "content");
  assert.throws(() => requireDomain(p, "analytics"));
  assert.throws(() =>
    authenticate(`Bearer ${sample}`, { ...config, MUSE_CONTENT_TOKEN_HASH: undefined }),
  );
  assert.throws(() =>
    authenticate(`Bearer ${sample}`, {
      ...config,
      MUSE_ANALYTICS_KEY_ID: "unit-analytics",
      MUSE_ANALYTICS_TOKEN_HASH: config.MUSE_CONTENT_TOKEN_HASH,
    }),
  );
});
test("pagination rejects unknown fields, invalid cursors, excessive limits and future dates", () => {
  assert.equal(parse(pageSchema, {}).limit, 50);
  for (const input of [{ limit: 101 }, { limit: 0 }, { cursor: "tampered" }, { sql: "anything" }])
    assert.throws(() => parse(pageSchema, input));
  assert.throws(() => validateSince("2030-01-01T00:00:00Z", Date.parse("2026-12-21")));
});
