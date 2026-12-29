import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";
import { endpoint } from "@/modules/api/private/ai-read/v1/use-cases/controller";
import { searchTerms } from "@/modules/api/private/ai-read/v1/use-cases/search-terms";
import { importTerms, purgeTerms } from "./repository";

test("aggregate import, frozen partitions, scope, cursor, revocation and retention", {
  skip: process.env.MUSE_DB_TEST !== "true",
  timeout: 60000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("@/modules/muse-capture/database");
  const saved = { ...process.env },
    id = randomUUID();
  const fake = "muse-search-terms-test-only-not-a-real-token";
  const key = createHash("sha256").update(fake).digest("hex");
  const date = "2026-11-09",
    now = new Date("2026-12-29T12:00:00Z");
  const row = {
    campaign_id: "123",
    term: "psicologo online",
    impressions: 100,
    clicks: 10,
    cost_micros: "123450000",
    conversions: 2,
  };
  const input = {
    schema_version: "1.0",
    source: "google_ads_aggregate",
    period_start: date,
    resolution: "week",
    currency: "BRL",
    timezone: "America/Sao_Paulo",
    conversion_action_id: "456",
    conversion_verified: true,
    rows: [row, { ...row, term: "terapia online" }, { ...row, term: "termo suprimido", clicks: 4 }],
  };
  const reviewed = new Set(input.rows.map((r) => r.term));
  const app = express();
  app.get("/terms", endpoint("test.terms", "search_terms", searchTerms));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", r));
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const root = `http://127.0.0.1:${addr.port}/terms?period_start=${date}&limit=1`;
  const headers = { Authorization: `Bearer ${fake}` };
  let owns = false;
  try {
    assert.equal(await db.muse_search_terms_period.count({ where: { block_start: date } }), 0);
    owns = true;
    await assert.rejects(importTerms(db, input, reviewed, true, now), /disabled/);
    assert.equal((await importTerms(db, input, reviewed, false, now)).visible_cells, 2);
    process.env.MUSE_SEARCH_TERMS_IMPORT_ENABLED = "true";
    await importTerms(db, input, reviewed, true, now);
    const repeated = await importTerms(db, input, reviewed, true, now);
    assert.ok("unchanged" in repeated && repeated.unchanged);
    await assert.rejects(
      importTerms(db, { ...input, rows: [row] }, reviewed, true, now),
      /immutable/,
    );
    await assert.rejects(
      importTerms(db, { ...input, resolution: "28_days" }, reviewed, true, now),
      /resolution_locked/,
    );
    const stored = await db.muse_search_terms_period.findUniqueOrThrow({
      where: { period_start: date },
    });
    assert.equal(JSON.stringify(stored.payload).includes("termo suprimido"), false);
    assert.equal((await fetch(root, { headers })).status, 404);
    process.env.MUSE_READ_ENABLED = "true";
    process.env.MUSE_SEARCH_TERMS_KEY_ID = id;
    process.env.MUSE_SEARCH_TERMS_TOKEN_HASH = key;
    assert.equal((await fetch(root, { headers })).status, 404);
    process.env.MUSE_SEARCH_TERMS_READ_ENABLED = "true";
    const first = await fetch(root, { headers });
    assert.equal(first.status, 200);
    const body = (await first.json()) as {
      data: { items: unknown[]; page: { next_cursor: string } };
    };
    assert.equal(body.data.items.length, 1);
    const cursor = body.data.page.next_cursor;
    assert.ok(cursor);
    assert.equal((await fetch(root + "&cursor=" + cursor, { headers })).status, 200);
    assert.equal(
      (await fetch(root.replace("limit=1", "limit=2") + "&cursor=" + cursor, { headers })).status,
      400,
    );
    assert.equal((await fetch(root + "&cursor=" + randomUUID(), { headers })).status, 410);
    delete process.env.MUSE_SEARCH_TERMS_TOKEN_HASH;
    assert.equal((await fetch(root, { headers })).status, 401);
    process.env.MUSE_CONTENT_KEY_ID = id;
    process.env.MUSE_CONTENT_TOKEN_HASH = key;
    assert.equal((await fetch(root, { headers })).status, 403);
    delete process.env.MUSE_CONTENT_TOKEN_HASH;
    process.env.MUSE_SEARCH_TERMS_TOKEN_HASH = key;
    await assert.rejects(purgeTerms(db, true, new Date("2029-12-01")), /disabled/);
    process.env.MUSE_SEARCH_TERMS_RETENTION_ENABLED = "true";
    await purgeTerms(db, true, new Date("2029-12-01"));
    const purged = await db.muse_search_terms_period.findUniqueOrThrow({
      where: { period_start: date },
    });
    assert.equal(purged.payload, null);
    assert.equal(purged.digest, null);
    assert.equal((await fetch(root, { headers })).status, 404);
  } finally {
    if (owns) await db.muse_search_terms_period.deleteMany({ where: { block_start: date } });
    await db.ai_read_access.deleteMany({
      where: { credential_id: { in: [`search_terms:${id}`, `content:${id}`] } },
    });
    await db.ai_read_cursors.deleteMany({
      where: { credential_id: { startsWith: `search_terms:${id}:` } },
    });
    for (const name of Object.keys(process.env)) if (!(name in saved)) delete process.env[name];
    Object.assign(process.env, saved);
    server.close();
    await db.$disconnect();
  }
});
