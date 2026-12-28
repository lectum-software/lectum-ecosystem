import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { DistributionContactResults } from "./contact-results-repository";
import { DistributionEnrollmentRepository } from "./enrollment-repository";

test("newcomer enrollment is concurrent-safe, persistent and never activates a cycle", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const users = Array.from({ length: 7 }, () => randomUUID());
  const repo = new DistributionEnrollmentRepository(db, activationId);
  try {
    await assert.rejects(() => repo.enroll([" "]), /invalid_professional_id/);
    assert.equal(await repo.enroll([]), 0);
    for (let index = 0; index < users.length; index += 1)
      await db.user.create({
        data: {
          id: users[index],
          name: "QA enrollment",
          email: `${users[index]}@example.invalid`,
          role: "psicologo",
          active: index !== 5,
          deleted: index === 6,
        },
      });
    assert.equal(await repo.enroll(users), 0);
    assert.equal(
      await db.distribution_activation.findUnique({ where: { id: activationId } }),
      null,
    );
    const activatedAt = new Date(Date.now() - 60_000);
    await db.distribution_activation.create({
      data: {
        id: activationId,
        activated_at: activatedAt,
        positions: { create: { professional_id: users[0], position: 0 } },
      },
    });
    const counts = await Promise.all(
      Array.from({ length: 8 }, () => repo.enroll([...users, users[1]])),
    );
    assert.equal(
      counts.reduce((sum, count) => sum + count, 0),
      4,
    );
    const read = () =>
      db.distribution_initial_position.findMany({
        where: { activation_id: activationId },
        orderBy: { position: "asc" },
      });
    const positions = await read();
    assert.deepEqual(
      positions.map(({ position }) => position),
      [0, 1, 2, 3, 4],
    );
    assert.equal(positions[0].professional_id, users[0]);
    assert.equal(positions[0].entered_at, null, "Initial snapshot remains unchanged");
    assert.ok(positions.slice(1).every(({ entered_at }) => entered_at! >= activatedAt));
    assert.equal(await repo.enroll([...users].reverse()), 0);
    assert.deepEqual(await read(), positions, "Reload or different context never resets entry");
    await db.user.update({ where: { id: users[1] }, data: { active: false } });
    assert.equal(await repo.enroll(users), 0);
    await db.user.update({ where: { id: users[1] }, data: { active: true } });
    assert.equal(await repo.enroll(users), 0);
    assert.deepEqual(await read(), positions, "Temporary absence preserves queue position");
    const results = new DistributionContactResults(db, activationId);
    const onlyNewcomer = await results.queue(new Set([users[1]]));
    assert.deepEqual(onlyNewcomer!.professionalIds, [users[1]]);
    for (let index = 0; index < 5; index += 1)
      await db.distribution_contact_result.create({
        data: {
          activation_id: activationId,
          professional_id: users[1],
          visitor_key: randomUUID(),
          source_contact_id: randomUUID(),
          first_contact_at: new Date(activatedAt.getTime() + 1_000),
        },
      });
    const credited = await results.queue(new Set(users));
    assert.equal(credited!.results.get(users[1])!.hasInitialPriority, false);
    assert.equal(credited!.professionalIds.length, 5);
    assert.equal(
      credited!.professionalIds.at(-1),
      users[1],
      "Earlier contacts never backdate newcomer entry",
    );
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
