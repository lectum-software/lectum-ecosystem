import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { FeedRepository } from "./repositories/FeedRepository";
import { localTimestamp } from "./use-cases/analytics";

test("feed reads 10000 synthetic deliveries with indexed filters and bounded complete groups", {
  skip: process.env.MUSE_DB_TEST !== "true",
  timeout: 90000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("@/modules/muse-capture/database");
  const pro = randomUUID(),
    activation = randomUUID(),
    surface = `test_${randomUUID().replaceAll("-", "")}`;
  try {
    await db.user.create({
      data: {
        id: pro,
        name: "Synthetic professional",
        role: "psicologo",
        email: `${pro}@example.invalid`,
      },
    });
    await db.distribution_activation.create({ data: { id: activation, activated_at: new Date() } });
    await db.$executeRaw`INSERT INTO distribution_video_exposures(id,activation_id,professional_id,visitor_key,video_key,context_key,issued_at,updated_at)
      SELECT ${surface}||g,${activation},${pro},'synthetic_private_visitor','synthetic_video_'||(g%10),'test',now(),now() FROM generate_series(1,10000) g`;
    await db.$executeRaw`INSERT INTO muse_video_deliveries(exposure_id,professional_id,video_key,surface,algorithm_version,policy_version,delivered_at,expires_at)
      SELECT id,professional_id,video_key,${surface},'synthetic_test','muse-video-v1',now(),now()+interval '1 day'
      FROM distribution_video_exposures WHERE activation_id=${activation}`;
    const today = localTimestamp(new Date()).slice(0, 10);
    const tomorrow = new Date(Date.parse(`${today}T12:00:00Z`) + 86400000)
      .toISOString()
      .slice(0, 10);
    const q = { from: today, to: tomorrow, surface, limit: 5 };
    const started = performance.now();
    const repo = new FeedRepository();
    const first = await repo.read(q, "video", new Date().toISOString(), null);
    assert.equal(first.items.length, 5);
    assert.equal(first.more, true);
    assert.equal(
      first.items.reduce((n, i) => n + (i.metrics.deliveries.value ?? 0), 0),
      5000,
    );
    const next = await repo.read(q, "video", new Date().toISOString(), first.items.at(-1)!.id);
    assert.equal(next.items.length, 5);
    assert.equal(next.more, false);
    assert.equal(
      next.items.reduce((n, i) => n + (i.metrics.deliveries.value ?? 0), 0),
      5000,
    );
    const professional = await repo.read(q, "psychologist", new Date().toISOString(), null);
    assert.equal(professional.items[0].metrics.deliveries.value, 10000);
    const elapsed = Math.round(performance.now() - started);
    assert.ok(elapsed < 45000, `bounded queries exceeded budget: ${elapsed}`);
    const plan = await db.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT exposure_id FROM muse_video_deliveries WHERE surface=${surface} AND delivered_at>=now()-interval '1 day' LIMIT 5001`;
    console.log(
      JSON.stringify({ synthetic_deliveries: 10000, query_elapsed_ms: elapsed, explain: plan }),
    );
  } finally {
    await db.user.deleteMany({ where: { id: pro } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.$disconnect();
  }
});
