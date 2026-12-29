import { test } from "node:test";
import assert from "node:assert/strict";
import { validateGuard, executeOff } from "./muse-off-guard.mjs";
const config = {
  version: 1,
  recipient: "local_rehearsal",
  image_id: "a".repeat(64),
  deadline: new Date().toISOString(),
  database_off: "/db-off",
  persist_off: "/persist-off",
  runtime_off: "/runtime-off",
  frontend_off: "/front-off",
  verify_off: "/verify-off",
  notify: "/notify",
};
test("OFF rehearsal never needs an ON operation and preserves independent retries", () => {
  validateGuard(config);
  const calls = [];
  const r = executeOff(config, (path, args) => {
    calls.push({ path, args });
    return path === "/db-off" ? 1 : 0;
  });
  assert.equal(calls.length, 6);
  assert.equal(r.off_verified, false);
  assert.equal(r.steps.runtime_off, true);
  assert.equal(r.notification_delivered, true);
  assert.equal(executeOff(config, () => 0).off_verified, true);
});
test("unconfirmed recipient and long/invalid deadline fail closed", () => {
  assert.throws(() => validateGuard({ ...config, recipient: "" }));
  assert.throws(() =>
    validateGuard({ ...config, deadline: new Date(Date.now() + 7200000).toISOString() }),
  );
  assert.throws(() => validateGuard({ ...config, runtime_off: "docker update" }));
});
