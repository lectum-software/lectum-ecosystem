import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { DistributionContactResults } from "./contact-results-repository";

test("result source follows the first confirmed contact through retries and identity merges", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const professional = randomUUID();
  const actors = Array.from({ length: 4 }, () => randomUUID());
  const users = [professional, ...actors];
  const base = Date.now() - 60_000;
  const repo = new DistributionContactResults(db, activationId, async () => true);
  const contact = (
    visitor: string,
    offset: number,
    actor: string | null = null,
    id: string = randomUUID(),
  ) =>
    db.contact_request.create({
      data: {
        id,
        psychologist_id: professional,
        user_id: actor,
        visitor_key: visitor,
        distribution_confirmed: true,
        createdAt: new Date(base + offset),
      },
    });
  const result = (visitorKey: string) =>
    db.distribution_contact_result.findUniqueOrThrow({
      where: {
        activation_id_professional_id_visitor_key: {
          activation_id: activationId,
          professional_id: professional,
          visitor_key: visitorKey,
        },
      },
    });
  const assertSource = async (visitorKey: string, source: { id: string; createdAt: Date }) => {
    const row = await result(visitorKey);
    assert.equal(row.source_contact_id, source.id);
    assert.equal(row.first_contact_at.getTime(), source.createdAt.getTime());
  };
  try {
    for (const id of users)
      await db.user.create({ data: { id, name: "QA source", email: `${id}@example.invalid` } });
    await db.distribution_activation.create({
      data: {
        id: activationId,
        activated_at: new Date(base),
        positions: { create: { professional_id: professional, position: 0 } },
      },
    });

    await t.test("late earlier contact replaces both date and source", async () => {
      const guest = randomUUID();
      const newer = await contact(guest, 20_000);
      const earlier = await contact(guest, 10_000);
      await repo.record(newer.id);
      assert.equal(await repo.record(earlier.id), "duplicate");
      await assertSource(`v:${guest}`, earlier);
      assert.equal(await repo.record(earlier.id), "processed");
      await repo.record((await contact(guest, 30_000)).id);
      await assertSource(`v:${guest}`, earlier);
    });

    await t.test(
      "equal timestamps have a deterministic source in either order and concurrently",
      async () => {
        for (const mode of ["ascending", "descending", "concurrent"]) {
          const guest = randomUUID();
          const prefix = randomUUID();
          const low = await contact(guest, 12_000, null, `${prefix}-a`);
          const high = await contact(guest, 12_000, null, `${prefix}-z`);
          if (mode === "concurrent") await Promise.all([repo.record(high.id), repo.record(low.id)]);
          else {
            const order = mode === "ascending" ? [low, high] : [high, low];
            for (const row of order) await repo.record(row.id);
          }
          await assertSource(`v:${guest}`, low);
        }
      },
    );

    await t.test(
      "earlier guest source transfers to an existing account result without unique collision",
      async () => {
        const guest = randomUUID();
        const signedIn = await contact(randomUUID(), 20_000, actors[0]);
        const earlier = await contact(guest, 10_000);
        await repo.record(signedIn.id);
        await repo.record(earlier.id);
        const bridge = await contact(guest, 30_000, actors[0]);
        await Promise.all([repo.record(bridge.id), repo.record(bridge.id)]);
        await assertSource(`u:${actors[0]}`, earlier);
        assert.equal(
          await db.distribution_contact_result.count({
            where: { activation_id: activationId, visitor_key: `v:${guest}` },
          }),
          0,
        );
        assert.equal(
          await db.distribution_contact_result.count({
            where: { source_contact_id: earlier.id },
          }),
          1,
        );
      },
    );

    await t.test("later guest result never replaces an earlier account source", async () => {
      const guest = randomUUID();
      const earlier = await contact(randomUUID(), 10_000, actors[1]);
      await repo.record(earlier.id);
      await repo.record((await contact(guest, 20_000)).id);
      await repo.record((await contact(guest, 30_000, actors[1])).id);
      await assertSource(`u:${actors[1]}`, earlier);
    });

    await t.test("identity merge uses the same deterministic timestamp tie-break", async () => {
      const guest = randomUUID();
      const prefix = randomUUID();
      const low = await contact(guest, 10_000, null, `${prefix}-a`);
      const high = await contact(randomUUID(), 10_000, actors[2], `${prefix}-z`);
      await repo.record(high.id);
      await repo.record(low.id);
      await repo.record((await contact(guest, 30_000, actors[2])).id);
      await assertSource(`u:${actors[2]}`, low);
    });

    await t.test("guest-only result retains its origin when promoted to an account", async () => {
      const guest = randomUUID();
      const earlier = await contact(guest, 10_000);
      await repo.record(earlier.id);
      await repo.record((await contact(guest, 30_000, actors[3])).id);
      await assertSource(`u:${actors[3]}`, earlier);
      assert.equal(
        (await repo.queue(new Set([professional])))?.results.get(professional)?.uniqueResults,
        8,
      );
    });
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
