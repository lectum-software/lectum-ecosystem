import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { authenticate } from "@/modules/api/private/ai-read/v1/auth";
import { museIntent } from "@/modules/api/private/directory/psychologists/muse-intent";

test("intent HTTP is unavailable before parsing or reading a receipt while OFF or expired", async () => {
  const prior = { ...process.env };
  const app = express();
  app.use(express.json());
  app.post("/:id/muse-intent", museIntent);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  try {
    for (const flags of [
      {
        MUSE_CONTACT_CAPTURE_ENABLED: "false",
        MUSE_CONTACT_CAPTURE_UNTIL: new Date(Date.now() + 10000).toISOString(),
      },
      { MUSE_CONTACT_CAPTURE_ENABLED: "true", MUSE_CONTACT_CAPTURE_UNTIL: "2020-01-01T00:00:00Z" },
    ]) {
      Object.assign(process.env, flags);
      process.env.MUSE_CAPTURE_PSEUDONYM_KEY = "local-test-fixture-not-a-production-key";
      const response = await fetch(`http://127.0.0.1:${address.port}/fixture-prof/muse-intent`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ arbitrary: "must_not_be_processed" }),
      });
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const body = (await response.json()) as Record<string, unknown>;
      assert.equal("data" in body, false);
    }
  } finally {
    server.close();
    await once(server, "close");
    for (const k of Object.keys(process.env)) if (!(k in prior)) delete process.env[k];
    Object.assign(process.env, prior);
  }
});
test("read deadline fails closed before token validation", () => {
  for (const deadline of ["invalid", "2020-01-01T00:00:00Z"])
    assert.throws(
      () =>
        authenticate("Bearer ignored", { MUSE_READ_ENABLED: "true", MUSE_READ_UNTIL: deadline }),
      (e) => typeof e === "object" && e !== null && "status" in e && e.status === 404,
    );
});
