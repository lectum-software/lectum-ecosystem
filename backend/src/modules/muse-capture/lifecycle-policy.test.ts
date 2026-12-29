import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  captureDeadlineValid,
  contactCutoff,
  permissionKey,
  smokeAuthorized,
} from "./lifecycle-policy";

test("P2 deadline expires exactly, no indefinite default; retention is thirty days", () => {
  const at = Date.parse("2026-12-29T20:00:00Z");
  assert.equal(captureDeadlineValid({}, at), false);
  assert.equal(
    captureDeadlineValid({ MUSE_CONTACT_CAPTURE_UNTIL: new Date(at).toISOString() }, at),
    false,
  );
  assert.equal(
    captureDeadlineValid({ MUSE_CONTACT_CAPTURE_UNTIL: new Date(at + 1).toISOString() }, at),
    true,
  );
  assert.equal(contactCutoff(new Date(at)).toISOString(), "2026-11-29T20:00:00.000Z");
  assert.notEqual(permissionKey("account", "same"), permissionKey("guest", "same"));
});
test("smoke requires separate server flag AND matching credential", () => {
  const fixture = "test_only_not_a_real_secret_12345678";
  const env = {
    MUSE_CONTACT_SMOKE_ENABLED: "true",
    MUSE_CONTACT_SMOKE_TOKEN_HASH: createHash("sha256").update(fixture).digest("hex"),
  };
  assert.equal(smokeAuthorized(fixture, env), true);
  assert.equal(smokeAuthorized("true", env), false);
  assert.equal(smokeAuthorized(fixture, { ...env, MUSE_CONTACT_SMOKE_ENABLED: "false" }), false);
});
