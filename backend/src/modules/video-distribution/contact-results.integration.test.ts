import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { DistributionContactResults } from "./contact-results-repository";

test("confirmed results are durable, concurrent, identity-safe and advance the queue", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const users = Array.from({ length: 4 }, () => randomUUID());
  const [professional, other, actor, secondActor] = users;
  const guest = randomUUID();
  const repo = new DistributionContactResults(db, activationId, async () => true);
  const contact = (
    visitor: string,
    actorId: string | null = null,
    confirmed = true,
    createdAt = new Date(),
  ) =>
    db.contact_request.create({
      data: {
        psychologist_id: professional,
        user_id: actorId,
        visitor_key: visitor,
        distribution_confirmed: confirmed,
        createdAt,
      },
    });
  try {
    for (const id of users)
      await db.user.create({
        data: { id, name: "QA distribution", email: `${id}@example.invalid` },
      });
    await db.user.update({ where: { id: professional }, data: { role: "psicologo" } });
    await db.psychologist_profile.create({
      data: {
        user_id: professional,
        published: true,
        whatsapp: "+5511999999999",
      },
    });
    const { ContactRepository } = await import(
      "../api/private/directory/psychologists/repositories/ContactRepository"
    );
    const publicContact = await new ContactRepository().registerClick({
      p: { id: professional },
      b: { measurement_allowed: false, contact_confirmed: true },
    });
    assert.equal(publicContact.ok, true, "Presentation video is not a prerequisite for contact");
    if (publicContact.ok) assert.equal(publicContact.data.tracked, false);
    assert.equal(await db.contact_request.count({ where: { psychologist_id: professional } }), 0);
    const legacyContact = await new ContactRepository().create({
      p: { id: professional },
      b: {
        patient_phone: "+5511999999999",
        consent_accepted: true,
        measurement_allowed: false,
        contact_confirmed: true,
      },
    });
    assert.equal(legacyContact.ok, true);
    if (legacyContact.ok) {
      const row = await db.contact_request.findUniqueOrThrow({
        where: { id: legacyContact.data.contact_request_id! },
      });
      assert.equal(
        row.distribution_confirmed,
        false,
        "Service consent does not authorize measurement",
      );
    }
    assert.equal(await repo.record("missing"), "disabled");
    const activatedAt = new Date(Date.now() - 60_000);
    await db.distribution_activation.create({
      data: {
        id: activationId,
        activated_at: activatedAt,
        positions: {
          create: [
            { professional_id: professional, position: 0 },
            { professional_id: other, position: 1 },
          ],
        },
      },
    });
    const old = await contact(randomUUID(), null, true, new Date(activatedAt.getTime() - 1));
    assert.equal(await repo.record(old.id), "historical");
    const legacy = await contact(randomUUID(), null, false);
    assert.equal(await repo.record(legacy.id), "ignored");
    const first = await contact(guest);
    const duplicateContacts = await Promise.all(Array.from({ length: 8 }, () => contact(guest)));
    await Promise.all([first, ...duplicateContacts].map(({ id }) => repo.record(id)));
    assert.equal(
      await db.distribution_contact_result.count({ where: { activation_id: activationId } }),
      1,
    );
    assert.equal(await repo.record(first.id), "processed");
    const authenticated = await contact(guest, actor);
    await repo.record(authenticated.id);
    let rows = await db.distribution_contact_result.findMany({
      where: { activation_id: activationId },
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].visitor_key, `u:${actor}`);
    assert.equal(rows[0].first_contact_at.getTime(), first.createdAt.getTime());
    // Sharing a browser does not merge distinct signed-in people.
    await repo.record((await contact(guest, secondActor)).id);
    assert.equal(
      (await repo.queue(new Set([professional, other])))?.results.get(professional)?.uniqueResults,
      2,
    );
    assert.deepEqual((await repo.queue(new Set([professional, other])))?.professionalIds, [
      professional,
      other,
    ]);
    await repo.record((await contact(randomUUID())).id);
    const afterThree = await repo.queue(new Set([professional, other]));
    assert.equal(afterThree?.results.get(professional)?.completedRounds, 1);
    assert.deepEqual(afterThree?.professionalIds, [other, professional]);
    await repo.record((await contact(randomUUID())).id);
    await repo.record((await contact(randomUUID())).id);
    assert.equal(
      (await repo.queue(new Set([professional])))?.results.get(professional)?.hasInitialPriority,
      false,
    );
    assert.equal(await repo.record((await contact(randomUUID(), professional)).id), "ignored");
    const denied = new DistributionContactResults(db, activationId, async () => false);
    assert.equal(await denied.record((await contact(randomUUID(), actor)).id), "not-permitted");
    assert.equal(await denied.record((await contact(guest)).id), "not-permitted");
    const pending = await contact(randomUUID());
    assert.equal(pending.distribution_processed_at, null);
    const failedContact = await contact(randomUUID(), secondActor);
    const failed = new DistributionContactResults(db, activationId, async () => {
      throw new Error("simulated consent outage");
    });
    await assert.rejects(failed.record(failedContact.id));
    assert.equal(
      (await db.contact_request.findUniqueOrThrow({ where: { id: failedContact.id } }))
        .distribution_processed_at,
      null,
    );
    await repo.reconcile();
    assert.ok(
      (await db.contact_request.findUniqueOrThrow({ where: { id: pending.id } }))
        .distribution_processed_at,
    );
    assert.equal(
      (await repo.queue(new Set([professional])))?.results.get(professional)?.uniqueResults,
      6,
    );
    assert.equal(await repo.reconcile(), 0);
    // Reconciling a guest already known as an account keeps the earliest result.
    const anotherGuest = randomUUID();
    await repo.record((await contact(anotherGuest)).id);
    await repo.record((await contact(anotherGuest, actor)).id);
    rows = await db.distribution_contact_result.findMany({
      where: { activation_id: activationId },
    });
    assert.equal(rows.length, 6);
    await db.user.update({ where: { id: actor }, data: { deleted: true } });
    assert.equal(
      (await repo.queue(new Set([professional])))?.results.get(professional)?.uniqueResults,
      5,
    );
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_initial_position.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  }
});
