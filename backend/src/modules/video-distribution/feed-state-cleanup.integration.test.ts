import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionFeedStateRepository } from "./feed-state-repository";

test("expired feed cleanup is bounded, concurrent and isolated from live states", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activation = randomUUID();
  const otherActivation = randomUUID();
  const ids = Array.from({ length: 6 }, () => randomUUID());
  const now = new Date();
  const repo = new DistributionFeedStateRepository(db, activation, undefined, () => now);
  try {
    await db.distribution_activation.createMany({
      data: [activation, otherActivation].map((id) => ({ id, activated_at: now })),
    });
    for (const [index, id] of ids.entries()) {
      await db.distribution_feed_state.create({
        data: {
          id,
          activation_id: index === 5 ? otherActivation : activation,
          visitor_key: randomUUID(),
          context_key: "qa-cleanup",
          members: [],
          batch_number: index === 2 ? null : 1,
          expires_at: new Date(now.getTime() + (index === 4 ? 60000 : -60000)),
          deliveries: { create: { video_id: randomUUID(), ordinal: 0 } },
        },
      });
    }
    // Independent workers must neither overlap nor erase the reserved IDs.
    const counts = await Promise.all([repo.clearExpired(2), repo.clearExpired(2)]);
    assert.equal(
      counts.reduce((sum, count) => sum + count, 0),
      4,
    );
    assert.equal(await repo.clearExpired(), 0);
    for (const [index, id] of ids.entries()) {
      const row = await db.distribution_feed_state.findUniqueOrThrow({ where: { id } });
      assert.equal(await repo.isReserved(id), true);
      assert.equal(row.batch_number, index < 4 ? 0 : 1);
      assert.equal(
        await db.distribution_feed_delivery.count({ where: { state_id: id } }),
        index < 4 ? 0 : 1,
      );
    }
  } finally {
    await db.distribution_feed_state.deleteMany({ where: { id: { in: ids } } });
    await db.distribution_activation.deleteMany({
      where: { id: { in: [activation, otherActivation] } },
    });
    await db.$disconnect();
  }
});
