import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mock, test } from "node:test";
import express from "express";

test("Muse foundation uses dedicated PostgreSQL, HTTP scope isolation, durable limits and audit", {
  skip: process.env.MUSE_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("@/modules/muse-capture/database");
  const { AccessRepository } = await import("./repositories/AccessRepository");
  const { endpoint } = await import("./use-cases/controller");
  const sample = "muse-integration-test-only-not-a-real-credential";
  const key = `test-${randomUUID()}`;
  process.env.MUSE_READ_ENABLED = "true";
  process.env.MUSE_CONTENT_KEY_ID = key;
  process.env.MUSE_CONTENT_TOKEN_HASH = createHash("sha256").update(sample).digest("hex");
  const principal = { id: `content:${key}`, domain: "content" as const };
  const app = express();
  app.all(
    "/ok",
    endpoint("test.ok", "content", async () => ({ data: { value: "public" }, rows: 1 })),
  );
  app.all(
    "/denied",
    endpoint("test.denied", "analytics", async () => ({
      data: { secret: "must-not-leak" },
      rows: 1,
    })),
  );
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const root = `http://127.0.0.1:${address.port}`;
  const headers = { Authorization: `Bearer ${sample}` };
  const repo = new AccessRepository();
  try {
    const denied = await fetch(`${root}/denied`, { headers });
    assert.equal(denied.status, 403);
    const error = (await denied.json()) as { schema_version: string; data?: unknown };
    assert.equal(error.schema_version, "1.0");
    assert.equal(error.data, undefined);
    const missing = await fetch(`${root}/ok`, { headers: { Cookie: "lectum_admin_session=fake" } });
    assert.equal(missing.status, 401);
    const write = await fetch(`${root}/ok`, { method: "POST", headers });
    assert.equal(write.status, 405);
    const ok = await fetch(`${root}/ok`, { headers });
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get("cache-control"), "no-store");
    assert.equal(((await ok.json()) as { data: { value: string } }).data.value, "public");
    const page = await repo.page(principal, "filters");
    const cursor = await repo.next(principal, page);
    assert.deepEqual(await repo.page(principal, "filters", cursor), page);
    await assert.rejects(repo.page(principal, "other-filter", cursor));
    await assert.rejects(repo.page({ ...principal, id: "other" }, "filters", cursor));
    await assert.rejects(repo.page({ ...principal, binding: "rotated" }, "filters", cursor));
    await db.$executeRaw`UPDATE ai_read_state SET revision=revision+1 WHERE id=1`;
    await assert.rejects(repo.page(principal, "filters", cursor));
    const expiring = await repo.next(principal, await repo.page(principal, "expiry"));
    await db.$executeRaw`UPDATE ai_read_cursors SET expires_at=now()-interval '1 second' WHERE id=${expiring}`;
    await assert.rejects(repo.page(principal, "expiry", expiring));
    await assert.rejects(repo.page(principal, "expiry", randomUUID()));
    const a = await repo.begin(principal, "test.lease");
    const b = await repo.begin(principal, "test.lease");
    await assert.rejects(repo.begin(principal, "test.lease"));
    await repo.finish(a, 200, 0, 1);
    await repo.finish(b, 200, 0, 1);
    const logs = await db.$queryRaw<
      Array<{ status: number; row_count: number }>
    >`SELECT status,row_count FROM ai_read_access WHERE credential_id=${principal.id}`;
    assert.ok(logs.some((r) => r.status === 403));
    assert.ok(logs.some((r) => r.status === 429));
    const failure = mock.method(AccessRepository.prototype, "finish", async () => {
      throw new Error("forced_audit_failure");
    });
    const unavailable = await fetch(`${root}/ok`, { headers });
    assert.equal(unavailable.status, 503);
    assert.equal(((await unavailable.json()) as { data?: unknown }).data, undefined);
    failure.mock.restore();
    const replacement = "replacement-test-only-not-a-real-credential";
    process.env.MUSE_CONTENT_TOKEN_HASH = createHash("sha256").update(replacement).digest("hex");
    assert.equal((await fetch(`${root}/ok`, { headers })).status, 401);
    assert.equal(
      (await fetch(`${root}/ok`, { headers: { Authorization: `Bearer ${replacement}` } })).status,
      200,
    );
    const quota = { id: `content:quota-${key}`, domain: "content" as const };
    for (let n = 0; n < 30; n++)
      await repo.finish(await repo.begin(quota, "test.quota"), 200, 0, 1);
    await assert.rejects(
      repo.begin(quota, "test.quota"),
      (e) => (e as { status: number }).status === 429,
    );
    const storedLogs = await db.$queryRaw<
      Array<Record<string, unknown>>
    >`SELECT * FROM ai_read_access WHERE credential_id=${principal.id}`;
    const serializedLogs = JSON.stringify(storedLogs);
    for (const forbidden of [sample, replacement, "127.0.0.1", "user-agent", "Authorization"])
      assert.equal(serializedLogs.includes(forbidden), false);
    await db.$executeRaw`DELETE FROM ai_read_access WHERE credential_id=${quota.id}`;
    delete process.env.MUSE_CONTENT_TOKEN_HASH;
    assert.equal((await fetch(`${root}/ok`, { headers })).status, 401);
  } finally {
    server.close();
    server.closeAllConnections();
    await db.ai_read_cursors.deleteMany({
      where: { credential_id: { startsWith: `${principal.id}:` } },
    });
    await db.$executeRaw`DELETE FROM ai_read_access WHERE credential_id=${principal.id}`;
    await db.$disconnect();
  }
});
