import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

test("pricing receipt is idempotent, isolated per account, and contains no contact data", {
  skip: process.env.PRICING_NOTICE_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.ok(
    (url.port === "55432" && url.pathname === "/lectum_courtesy_review_20261104") ||
      (url.port === "55461" && url.pathname === "/lectum_distribution_test"),
    "Pricing receipt tests require an explicitly isolated local database",
  );
  const { default: db } = await import("@/infra/database/prisma");
  const { getPricingNotice, acknowledgePricingNotice } = await import("./repository");
  const ids = [randomUUID(), randomUUID()];
  try {
    for (const id of ids)
      await db.user.create({
        data: { id, name: "QA pricing receipt", email: `${id}@example.invalid` },
      });
    assert.deepEqual(await getPricingNotice(ids[0]), { acknowledged: false });
    await Promise.all([acknowledgePricingNotice(ids[0]), acknowledgePricingNotice(ids[0])]);
    assert.deepEqual(await getPricingNotice(ids[0]), { acknowledged: true });
    assert.deepEqual(await getPricingNotice(ids[1]), { acknowledged: false });
    const rows = await db.user_background.findMany({ where: { user_id: ids[0] } });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].data, { version: "v1" });
  } finally {
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});
