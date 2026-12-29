import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";
import { deriveMeasurement } from "@/modules/video-measurement/policy";
import { localTimestamp } from "./use-cases/analytics";
import { endpoint } from "./use-cases/controller";
import { dailySummary } from "./use-cases/daily";
import { prepareDailyRollup, purgeDailyRollups } from "./use-cases/daily-rollup";
import { operationalHealth } from "./use-cases/operational-health";

test("daily rollup persists sufficient statistics, replaces revisions, survives evidence expiry and enforces HTTP scope", {
  skip: process.env.MUSE_DB_TEST !== "true",
  timeout: 180000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("@/modules/muse-capture/database");
  const now = new Date(),
    today = localTimestamp(now).slice(0, 10);
  const day = localTimestamp(new Date(now.getTime() - 86400000)).slice(0, 10);
  const pro = randomUUID(),
    activation = randomUUID(),
    key = `daily-${randomUUID()}`;
  const ids = [randomUUID(), randomUUID()];
  const fake = "muse-daily-test-only-not-a-real-credential";
  const app = express();
  app.get("/daily", endpoint("test.daily", "feed", dailySummary));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", r));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const root = `http://127.0.0.1:${address.port}/daily?from=${day}&to=${today}&limit=1`;
  process.env.MUSE_READ_ENABLED = "true";
  process.env.MUSE_FEED_KEY_ID = key;
  process.env.MUSE_FEED_TOKEN_HASH = createHash("sha256").update(fake).digest("hex");
  const headers = { Authorization: `Bearer ${fake}` };
  let ownsDay = false;
  try {
    assert.equal(
      await db.muse_daily_run.count({ where: { day } }),
      0,
      "test requires an unused day",
    );
    ownsDay = true;
    await db.user.create({
      data: {
        id: pro,
        name: "Synthetic private name",
        email: `${pro}@example.invalid`,
        role: "psicologo",
      },
    });
    await db.distribution_activation.create({ data: { id: activation, activated_at: now } });
    for (let i = 0; i < 2; i++) {
      await db.distribution_video_exposure.create({
        data: {
          id: ids[i],
          activation_id: activation,
          professional_id: pro,
          visitor_key: "private-visitor",
          video_key: `synthetic-video-${i}`,
          context_key: "test",
          issued_at: now,
          updated_at: now,
        },
      });
      await db.muse_video_delivery.create({
        data: {
          exposure_id: ids[i],
          professional_id: pro,
          video_key: `synthetic-video-${i}`,
          surface: "test_daily",
          community_slug: "test-community",
          policy_version: "muse-video-v1",
          algorithm_version: "test",
          delivered_at: new Date(`${day}T15:00:00-03:00`),
          expires_at: new Date(now.getTime() + 86400000),
        },
      });
    }
    const snapshot = {
      observation_id: randomUUID(),
      exposure_id: ids[0],
      revision: 1,
      elapsed_ms: 6000,
      visible_ms: 6000,
      longest_visible_ms: 6000,
      intervals: [
        {
          startMs: 0,
          endMs: 6000,
          mediaStartMs: 0,
          mediaEndMs: 6000,
          playbackRate: 1,
          visibleFraction: 0.8 as const,
          playing: true as const,
          buffering: false as const,
          documentVisible: true as const,
        },
      ],
      events: [],
      closure: "scroll_pass" as const,
      partial: false,
    };
    await db.muse_video_measurement.create({
      data: {
        id: snapshot.observation_id,
        exposure_id: ids[0],
        session_ref: "private-session",
        revision: 1,
        payload_hash: "test",
        snapshot,
        metrics: deriveMeasurement(snapshot, 10000),
      },
    });
    await assert.rejects(prepareDailyRollup(db, day, true), /daily_disabled/);
    const preview = await prepareDailyRollup(db, day);
    assert.equal(preview.deliveries, 2);
    assert.equal(preview.dry_run, true);
    assert.equal(await db.muse_daily_run.count({ where: { day } }), 0);
    process.env.MUSE_DAILY_ROLLUP_ENABLED = "true";
    await assert.rejects(prepareDailyRollup(db, day, true), /retention_approval/);
    process.env.MUSE_DAILY_RETENTION_DAYS = "90"; // Test-only choice, not approved operational retention.
    await prepareDailyRollup(db, day, true);
    const before = await db.muse_daily_run.findUniqueOrThrow({ where: { day } });
    assert.equal(before.groups, 2);
    const saved = await db.muse_daily_rollup.findMany({ where: { day } });
    const rendered = JSON.stringify(saved);
    for (const secret of [
      "private-visitor",
      "private-session",
      "Synthetic private name",
      "example.invalid",
      ...ids,
      snapshot.observation_id,
    ])
      assert.equal(rendered.includes(secret), false);
    const sums = saved.map(
      (r) =>
        r.summary as {
          metrics: {
            effective_time_ms: { numerator: number | null };
            mean_retention: { numerator: number | null; denominator: number };
          };
        },
    );
    assert.equal(
      sums.reduce((n, s) => n + (s.metrics.effective_time_ms.numerator ?? 0), 0),
      6000,
    );
    assert.equal(
      sums.reduce((n, s) => n + s.metrics.mean_retention.denominator, 0),
      1,
    );
    assert.equal(
      sums.some((s) => s.metrics.effective_time_ms.numerator === null),
      true,
    );
    const first = await fetch(root, { headers });
    assert.equal(first.status, 200);
    const body = (await first.json()) as {
      data: { items: unknown[]; page: { next_cursor: string } };
    };
    assert.equal(body.data.items.length, 1);
    assert.ok(body.data.page.next_cursor);
    const cursor = body.data.page.next_cursor;
    const second = await fetch(`${root}&cursor=${cursor}`, { headers });
    assert.equal(second.status, 200);
    await prepareDailyRollup(db, day, true);
    let after = await db.muse_daily_run.findUniqueOrThrow({ where: { day } });
    assert.notEqual(before.revision, after.revision);
    assert.equal(after.deliveries, 2);
    assert.equal(before.expires_at.getTime(), after.expires_at.getTime());
    assert.equal((await fetch(`${root}&cursor=${cursor}`, { headers })).status, 400);
    // A bounded batch must never replace a complete snapshot with truncated evidence.
    await db.$executeRaw`INSERT INTO distribution_video_exposures(id,activation_id,professional_id,visitor_key,video_key,context_key,issued_at,updated_at)
      SELECT ${key}||g,${activation},${pro},'test-only','bounded_overflow','test',now(),now() FROM generate_series(1,5001) g`;
    await db.$executeRaw`INSERT INTO muse_video_deliveries(exposure_id,professional_id,video_key,surface,algorithm_version,policy_version,delivered_at,expires_at)
      SELECT id,professional_id,video_key,'test_daily','test','muse-video-v1',${new Date(`${day}T15:00:00-03:00`)},now()+interval '1 day'
      FROM distribution_video_exposures WHERE activation_id=${activation} AND video_key='bounded_overflow'`;
    await db.$executeRaw`INSERT INTO distribution_video_exposures(id,activation_id,professional_id,visitor_key,video_key,context_key,issued_at,updated_at)
      SELECT ${key}||'scale'||g,${activation},${pro},'test-only','scale-video-'||((g-1)/4),'test',now(),now() FROM generate_series(1,2400) g`;
    await db.$executeRaw`INSERT INTO muse_video_deliveries(exposure_id,professional_id,video_key,surface,algorithm_version,policy_version,delivered_at,expires_at)
      SELECT id,professional_id,video_key,id,'test','muse-video-v1',${new Date(`${day}T15:00:00-03:00`)},now()+interval '1 day'
      FROM distribution_video_exposures WHERE activation_id=${activation} AND video_key LIKE 'scale-video-%'`;
    const scale = await prepareDailyRollup(db, day, true);
    assert.equal(scale.deliveries, 7403);
    assert.equal(scale.groups, 2403);
    assert.equal(await db.muse_daily_rollup.count({ where: { day } }), 2403);
    const overflow = await db.muse_daily_rollup.findFirstOrThrow({
      where: {
        day,
        surface: "test_daily",
        professional_id: pro,
        summary: { path: ["metrics", "deliveries", "value"], equals: 5001 },
      },
    });
    assert.ok(overflow);
    await db.distribution_video_exposure.deleteMany({
      where: { activation_id: activation, id: { notIn: ids } },
    });
    // A smaller source cannot overwrite a complete snapshot.
    await assert.rejects(prepareDailyRollup(db, day, true), /source_shrank/);
    assert.equal(await db.muse_daily_rollup.count({ where: { day } }), 2403);
    // Restore the intentionally synthetic day for the remaining expiry tests.
    await db.muse_daily_run.delete({ where: { day } });
    await prepareDailyRollup(db, day, true);
    after = await db.muse_daily_run.findUniqueOrThrow({ where: { day } });

    delete process.env.MUSE_FEED_TOKEN_HASH;
    process.env.MUSE_CONTENT_KEY_ID = key;
    process.env.MUSE_CONTENT_TOKEN_HASH = createHash("sha256").update(fake).digest("hex");
    assert.equal((await fetch(root, { headers })).status, 403);
    delete process.env.MUSE_CONTENT_TOKEN_HASH;
    process.env.MUSE_FEED_TOKEN_HASH = createHash("sha256").update(fake).digest("hex");
    await db.muse_video_delivery.updateMany({
      where: { exposure_id: { in: ids } },
      data: { expires_at: new Date(now.getTime() - 1) },
    });
    await assert.rejects(prepareDailyRollup(db, day, true), /source_expired/);
    assert.equal(
      (await db.muse_daily_run.findUniqueOrThrow({ where: { day } })).revision,
      after.revision,
    );
    await db.muse_video_delivery.deleteMany({ where: { exposure_id: { in: ids } } });
    assert.equal((await fetch(root, { headers })).status, 200);
    assert.equal(await db.muse_daily_rollup.count({ where: { day } }), 2);
    await assert.rejects(prepareDailyRollup(db, day, true), /source_shrank/);

    await db.ai_content_downloads.createMany({
      data: [
        {
          asset_id: `${key}-stale`,
          provider_uid: "test-only",
          state: "ready",
          observed_at: new Date(now.getTime() - 2 * 86400000),
        },
        {
          asset_id: `${key}-stuck`,
          provider_uid: "test-only",
          state: "preparing",
          lease_until: new Date(now.getTime() - 1000),
        },
        { asset_id: `${key}-failed`, provider_uid: "test-only", state: "unavailable", attempts: 3 },
      ],
    });
    await db.ai_read_access.create({
      data: {
        id: key,
        credential_id: `feed:${key}`,
        domain: "feed",
        route: "test.daily",
        status: 503,
        lease_until: now,
      },
    });
    const health = await operationalHealth(db);
    for (const code of ["http_503", "stale_readiness", "stuck_readiness", "failed_readiness"])
      assert.ok(
        health.alerts.some((a) => a.code === code),
        code,
      );
    assert.equal(health.status, "critical");

    assert.equal(health.loss_total, null);
    assert.ok(health.checked_at);
    assert.equal((await purgeDailyRollups(db)).deleted, 0);
    await db.muse_daily_run.update({
      where: { day },
      data: { expires_at: new Date(now.getTime() - 1) },
    });
    const expiredResponse = await fetch(root, { headers });
    assert.equal(expiredResponse.status, 200);
    assert.deepEqual(
      ((await expiredResponse.json()) as { data: { items: unknown[] } }).data.items,
      [],
    );
    await assert.rejects(purgeDailyRollups(db, true), /retention_disabled/);
    process.env.MUSE_DAILY_RETENTION_ENABLED = "true";
    assert.equal((await purgeDailyRollups(db, true)).deleted, 1);
    assert.equal(await db.muse_daily_rollup.count({ where: { day } }), 0);
  } finally {
    if (ownsDay) await db.muse_daily_run.deleteMany({ where: { day } });
    await db.ai_content_downloads.deleteMany({
      where: { asset_id: { in: [`${key}-stale`, `${key}-stuck`, `${key}-failed`] } },
    });
    await db.user.deleteMany({ where: { id: pro } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.ai_read_access.deleteMany({
      where: { credential_id: { in: [`feed:${key}`, `content:${key}`] } },
    });
    await db.ai_read_cursors.deleteMany({
      where: { credential_id: { startsWith: `feed:${key}` } },
    });
    for (const name of [
      "MUSE_READ_ENABLED",
      "MUSE_FEED_KEY_ID",
      "MUSE_FEED_TOKEN_HASH",
      "MUSE_CONTENT_KEY_ID",
      "MUSE_CONTENT_TOKEN_HASH",
      "MUSE_DAILY_ROLLUP_ENABLED",
      "MUSE_DAILY_RETENTION_DAYS",
      "MUSE_DAILY_RETENTION_ENABLED",
    ])
      delete process.env[name];
    server.close();
    await db.$disconnect();
  }
});
