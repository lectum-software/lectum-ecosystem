import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { BatchInput } from "./batch-policy";
import { DistributionBatchResume } from "./batch-resume-service";
import { DistributionContactResults } from "./contact-results-repository";
import { ContactedProfessionalsRepository } from "./contacted-professionals-repository";

test("resume excludes confirmed contacts and preserves other interested professionals", {
  skip: process.env.DISTRIBUTION_RESULTS_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55461");
  assert.equal(url.pathname, "/lectum_distribution_test");
  const { default: db } = await import("@/infra/database/prisma");
  const activationId = randomUUID();
  const [actor, otherActor, ...professionals] = Array.from({ length: 10 }, () => randomUUID());
  const [a, b, c, d, e, f] = professionals;
  const guest = randomUUID();
  const viewer = { userId: actor, visitorKey: guest, measurementAllowed: true };
  let permitted = true;
  const contacts = new ContactedProfessionalsRepository(db, activationId, async () => permitted);
  const resume = new DistributionBatchResume(contacts);
  const ledger = new DistributionContactResults(db, activationId, async () => true);
  const input: Omit<BatchInput, "contactedProfessionalIds"> = {
    professionals: [d, e, a, b, c, f].map((id) => ({
      id,
      eligible: true,
      initialPriority: false,
      videos: [0, 1].map((n) => ({
        id: `${id}:${n}`,
        postId: `${id}:${n}`,
        kind: "response",
        available: true,
        relevant: true,
      })),
    })),
    previous: [a, b, c].map((id) => ({
      professionalId: id,
      interestedBatches: 0,
      weakBatches: 0,
      signal: "interested",
    })),
    seenVideoIds: new Set([a, b, c].map((id) => `${id}:0`)),
    skippedVideoIds: new Set(),
    hiddenProfessionalIds: new Set(),
    recentPostIds: [],
  };
  const createContact = (professional: string, userId: string | null, confirmed = true) =>
    db.contact_request.create({
      data: {
        psychologist_id: professional,
        user_id: userId,
        visitor_key: guest,
        distribution_confirmed: confirmed,
      },
    });
  try {
    for (const id of [actor, otherActor, ...professionals])
      await db.user.create({
        data: { id, name: "QA resume", email: `${id}@example.invalid` },
      });
    assert.equal((await contacts.list(viewer, professionals)).permitted, false);
    await db.distribution_activation.create({
      data: { id: activationId, activated_at: new Date(Date.now() - 60_000) },
    });
    await createContact(b, actor, false);
    await createContact(c, otherActor);
    const deleted = await createContact(d, actor);
    await db.contact_request.update({ where: { id: deleted.id }, data: { deleted: true } });
    const historical = await createContact(e, actor);
    await db.contact_request.update({
      where: { id: historical.id },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });
    await createContact(actor, actor);
    assert.equal((await contacts.list(viewer, [actor])).professionalIds.size, 0);
    const confirmed = await createContact(a, actor);
    assert.deepEqual((await contacts.list(viewer, professionals)).professionalIds, new Set([a]));
    const before = structuredClone(input);
    const result = await resume.next(viewer, input);
    assert.equal(result.status, "ready");
    assert.deepEqual(
      result.members.map((member) => member.professionalId),
      [b, c, d, e, f],
    );
    assert.deepEqual(
      result.members.slice(0, 2).map((member) => member.videoId),
      [`${b}:1`, `${c}:1`],
    );
    assert.ok(result.members.slice(0, 2).every((member) => member.reason === "continuation"));
    assert.deepEqual(input, before, "returning does not mutate or reset stored progress");
    assert.deepEqual(await resume.next(viewer, input), result, "repeated resume is stable");
    await ledger.record(confirmed.id);
    assert.deepEqual(
      await resume.next(viewer, input),
      result,
      "worker completion keeps the same funnel",
    );
    const missing = structuredClone(input);
    missing.professionals
      .find((item) => item.id === b)!
      .videos.forEach((video) => {
        video.available = false;
      });
    assert.deepEqual(
      (await resume.next(viewer, missing)).members.map((member) => member.professionalId),
      [c, d, e, f],
    );

    const other = { ...viewer, userId: otherActor };
    assert.deepEqual((await contacts.list(other, professionals)).professionalIds, new Set([c]));
    const anonymous = { ...viewer, userId: null };
    assert.equal(
      (await contacts.list(anonymous, professionals)).permitted,
      false,
      "claimed guest does not expose account history",
    );
    const unclaimedGuest = randomUUID();
    const guestContact = await db.contact_request.create({
      data: { psychologist_id: d, visitor_key: unclaimedGuest, distribution_confirmed: true },
    });
    const guestViewer = { ...anonymous, visitorKey: unclaimedGuest };
    assert.deepEqual(
      (await contacts.list(guestViewer, professionals)).professionalIds,
      new Set([d]),
    );
    await ledger.record(guestContact.id);
    assert.deepEqual(
      (await contacts.list(guestViewer, professionals)).professionalIds,
      new Set([d]),
    );
    assert.equal(
      (await contacts.list({ ...guestViewer, measurementAllowed: false }, professionals)).permitted,
      false,
    );
    assert.equal(
      (await contacts.list({ ...anonymous, visitorKey: null }, professionals)).permitted,
      false,
    );
    assert.equal((await contacts.list(viewer, [f])).professionalIds.size, 0);
    permitted = false;
    const denied = await resume.next(viewer, input);
    assert.ok(denied.members.every((member) => member.reason !== "continuation"));
    assert.equal((await contacts.list(viewer, professionals)).professionalIds.size, 0);
    permitted = true;
    await db.user.update({ where: { id: actor }, data: { active: false } });
    assert.equal((await contacts.list(viewer, professionals)).permitted, false);
  } finally {
    await db.distribution_contact_result.deleteMany({ where: { activation_id: activationId } });
    await db.distribution_activation.deleteMany({ where: { id: activationId } });
    await db.user.deleteMany({ where: { id: { in: [actor, otherActor, ...professionals] } } });
    await db.$disconnect();
  }
});
