import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/external/generated/prisma/client";
import { DistributionActivationRepository } from "../src/modules/video-distribution/activation-repository";

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  assert.equal(url.protocol, "postgresql:");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  assert.equal(url.search, "");
  const database = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
  const users: string[] = [];
  let ownsActivation = false;
  try {
    assert.equal(
      await database.distribution_activation.count(),
      0,
      "Use an empty isolated database",
    );
    const repository = new DistributionActivationRepository(database);
    assert.equal(await repository.read(), null);
    await assert.rejects(repository.initialize([]), /empty_distribution_activation/);
    await assert.rejects(repository.initialize([""]), /invalid_professional_id/);
    await assert.rejects(repository.initialize(["missing-local-professional"]));
    assert.equal(
      await repository.read(),
      null,
      "Failed initialization must roll back its timestamp",
    );
    for (let index = 0; index < 12; index += 1) {
      const user = await database.user.create({
        data: {
          name: "Distribution local test",
          role: "psicologo",
          email: `${randomUUID()}@example.invalid`,
        },
        select: { id: true },
      });
      users.push(user.id);
    }
    ownsActivation = true;
    const snapshots = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        repository.initialize(index % 2 ? users.toReversed() : [...users, users[0]]),
      ),
    );
    const initial = snapshots[0];
    for (const snapshot of snapshots) assert.deepEqual(snapshot, initial);
    assert.equal(initial.positions.length, users.length);
    assert.deepEqual(
      initial.positions.map((item) => item.position),
      users.map((_, index) => index),
    );
    assert.deepEqual(
      initial.positions.map((item) => item.professional_id).toSorted(),
      users.toSorted(),
    );
    assert.deepEqual(
      await repository.initialize([users[0]]),
      initial,
      "Retries must not replace the draw",
    );
    await database.$disconnect();
    assert.deepEqual(
      await new DistributionActivationRepository(database).read(),
      initial,
      "Reconnecting must preserve the activation and order",
    );
    console.log("PASS: atomic draw, eight concurrent activations, retry, reconnect, rollback");
  } finally {
    if (ownsActivation) {
      await database.distribution_initial_position.deleteMany({
        where: { professional_id: { in: users } },
      });
      await database.distribution_activation.deleteMany({ where: { id: "global-v1" } });
    }
    await database.user.deleteMany({ where: { id: { in: users } } });
    await database.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
