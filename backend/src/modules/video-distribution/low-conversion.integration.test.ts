import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { DistributionContactResults } from "./contact-results-repository";
import { exposureContextKey } from "./exposure-context";
import { DistributionLowConversionMonitoring } from "./low-conversion-repository";

test("monitoring uses contextual canonical results without changing data or the queue", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activation = randomUUID();
  const professional = randomUUID();
  const peer = randomUUID();
  const now = new Date();
  const issued = new Date(now.getTime() - 60000);
  const contactAt = new Date(now.getTime() - 30000);
  const context = exposureContextKey("home", "qa");
  const ledger = new DistributionContactResults(db, activation, async () => true);
  const monitoring = new DistributionLowConversionMonitoring(db, activation, () => now);
  const exposure = (owner: string, index: number, contextKey = context) => ({
    id: randomUUID(),
    activation_id: activation,
    professional_id: owner,
    visitor_key: `v:${randomUUID()}`,
    video_key: `${owner}-${index}`,
    context_key: contextKey,
    issued_at: issued,
    qualified: true,
    effective_ms: 5000,
  });
  const own = Array.from({ length: 100 }, (_, index) => exposure(professional, index));
  const peers = Array.from({ length: 100 }, (_, index) => exposure(peer, index));
  const contact = async (row: (typeof own)[number], attributed = true, confirmed = true) => {
    const receipt = await db.contact_request.create({
      data: {
        psychologist_id: row.professional_id,
        visitor_key: row.visitor_key.slice(2),
        createdAt: contactAt,
        channel: "whatsapp",
        distribution_confirmed: confirmed,
        distribution_exposure_id: attributed ? row.id : null,
      },
    });
    await ledger.record(receipt.id);
    return receipt;
  };
  try {
    for (const id of [professional, peer])
      await db.user.create({
        data: { id, name: "QA monitoring", email: `${id}@example.invalid`, role: "psicologo" },
      });
    assert.equal(await monitoring.read(professional), null);
    await db.distribution_activation.create({
      data: { id: activation, activated_at: new Date(now.getTime() - 31 * 86400000) },
    });
    await db.distribution_video_exposure.createMany({ data: [...own.slice(0, 99), ...peers] });
    for (const row of peers.slice(0, 5)) await contact(row);
    await contact(peers[0]);
    await contact(own[0]);
    await contact(own[1]);
    await contact(own[2], true, false);
    await t.test("99 qualified opportunities are insufficient and retries count once", async () => {
      const result = await monitoring.read(professional);
      assert.equal(result?.status, "insufficient_data");
      assert.equal(result?.globalResults, 2);
      assert.equal(result?.expectedResults, 4.95);
    });
    await db.distribution_video_exposure.create({ data: own[99] });
    await t.test(
      "100 comparable opportunities and two of five expected results trigger review",
      async () => {
        const before = await db.distribution_contact_result.count({
          where: { activation_id: activation },
        });
        const result = await monitoring.read(professional);
        assert.equal(result?.status, "low_conversion");
        assert.equal(result?.expectedResults, 5);
        assert.equal(result?.attributedResults, 2);
        assert.equal(result?.creditedResults, 2);
        assert.equal(
          await db.distribution_contact_result.count({ where: { activation_id: activation } }),
          before,
        );
        assert.equal(
          await db.distribution_video_exposure.count({ where: { activation_id: activation } }),
          200,
        );
      },
    );
    await t.test(
      "another surface and deliveries before thirty days do not change the reference",
      async () => {
        const unrelated = exposure(peer, 999, exposureContextKey("community", "qa"));
        const old = {
          ...exposure(professional, 999),
          issued_at: new Date(now.getTime() - 30 * 86400000 - 1),
        };
        await db.distribution_video_exposure.createMany({ data: [unrelated, old] });
        await contact(unrelated);
        const result = await monitoring.read(professional);
        assert.equal(result?.qualified, 100);
        assert.equal(result?.expectedResults, 5);
        assert.equal(result?.comparableContexts, 1);
      },
    );
    await t.test("an unattributed global result prevents a misleading alert", async () => {
      await contact(own[3], false);
      const result = await monitoring.read(professional);
      assert.equal(result?.globalResults, 3);
      assert.equal(result?.attributedResults, 2);
      assert.equal(result?.status, "not_flagged");
      assert.equal(JSON.stringify(result).includes(own[0].visitor_key), false);
    });
    await t.test(
      "missing professional and invalid arguments never produce classifications",
      async () => {
        assert.equal(await monitoring.read(randomUUID()), null);
        await assert.rejects(() => monitoring.read(""));
      },
    );
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activation } });
    await db.contact_request.deleteMany({
      where: { psychologist_id: { in: [professional, peer] } },
    });
    await db.distribution_video_exposure.deleteMany({ where: { activation_id: activation } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activation } });
    await db.distribution_activation.deleteMany({ where: { id: activation } });
    await db.user.deleteMany({ where: { id: { in: [professional, peer] } } });
    await db.$disconnect();
  }
});
