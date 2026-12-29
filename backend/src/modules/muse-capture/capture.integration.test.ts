import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { Prisma } from "@/external/generated/prisma/client";

test("P2 PostgreSQL: tickets, expiry, revocation serialization, smoke and retention", {
  skip: process.env.MUSE_DB_TEST !== "true",
  timeout: 60000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55473");
  assert.equal(url.pathname, "/lectum_muse_p2");
  const { default: db } = await import("./database");
  const { canonicalContact } = await import("./repository");
  const { issueContactTicket } = await import("./tickets");
  const { setContactControl, purgeContactSnapshots } = await import("./retention");
  const { contactPermission } = await import("./permission");
  const { AttributionRepository } = await import("@/modules/marketing/attribution-repository");
  const { MARKETING_CONSENT_POLICY: policy } = await import("@/modules/marketing/consent-policy");
  const { AnalyticsRepository } = await import(
    "@/modules/api/private/ai-read/v1/repositories/AnalyticsRepository"
  );
  const { localTimestamp } = await import("@/modules/api/private/ai-read/v1/use-cases/analytics");
  const professional = `p2-${randomUUID()}`;
  const guest = "ab".repeat(32); // fixture, never an operational credential
  const identity = {
    actorId: null,
    guestToken: guest,
    visitorId: `test-${randomUUID()}`,
    sessionId: `session-${randomUUID()}`,
    professionalId: professional,
  };
  const original = { ...process.env };

  try {
    process.env.MUSE_CONTACT_CAPTURE_ENABLED = "true";
    process.env.MUSE_CONTACT_CAPTURE_UNTIL = new Date(Date.now() + 1800000).toISOString();
    process.env.MUSE_CAPTURE_PSEUDONYM_KEY = "local-test-only-never-production-pseudonym";
    process.env.MUSE_CONTACT_CONTROL_ENABLED = "true";
    process.env.MUSE_CONTACT_RETENTION_ENABLED = "true";
    await db.user.create({
      data: {
        id: professional,
        name: "Public fixture",
        email: `${randomUUID()}@example.invalid`,
        role: "psicologo",
        psychologist_profile: { create: { published: true, whatsapp: "+5511999999999" } },
      },
    });
    await setContactControl(db, new Date(Date.now() + 1800000));
    const guestRepo = new AttributionRepository(policy, { enabled: false, host: null });
    await guestRepo.captureGuest({
      token: guest,
      accepted: true,
      document_version: policy.documentVersion!,
      campaigns: {},
    });
    const issue = (smoke = false) =>
      db.$transaction((tx) => issueContactTicket(tx, identity, smoke));
    const create = (tx: Prisma.TransactionClient) =>
      tx.contact_request.create({
        data: { psychologist_id: professional, channel: "whatsapp" },
        select: { id: true },
      });
    const run = (ticket: string, extra = {}) =>
      db.$transaction((tx) =>
        canonicalContact(
          tx,
          {
            ...identity,
            allowed: true,
            traffic: "unclassified",
            raw: JSON.stringify({
              event_id: randomUUID(),
              ticket_id: ticket,
              session_id: identity.sessionId,
              path: "/psicologos",
              click_ids: null,
            }),
            ...extra,
          },
          () => create(tx),
        ),
      );
    assert.equal(await db.$transaction((tx) => contactPermission(tx, null, "cd".repeat(32))), null);
    const ticket = await issue();
    assert.ok(ticket);
    const pair = await Promise.all([run(ticket.ticket_id), run(ticket.ticket_id)]);
    assert.ok(pair[0].id);
    assert.equal(pair[0].id, pair[1].id);
    assert.equal(
      await db.ai_contact_snapshot.count({ where: { professional_id: professional } }),
      1,
    );
    const snap = await db.ai_contact_snapshot.findUniqueOrThrow({
      where: { contact_id: pair[0].id },
    });
    assert.equal(snap.consent_coverage, "verified_guest_receipt");
    assert.ok(!JSON.stringify(snap).includes(identity.visitorId));
    // Exercise the real intent HTTP handler and real contact use case against this database.
    const { createHash } = await import("node:crypto");
    const { once } = await import("node:events");
    const { default: express } = await import("express");
    const { museIntent } = await import(
      "@/modules/api/private/directory/psychologists/muse-intent"
    );
    const { contactClick } = await import(
      "@/modules/api/private/directory/psychologists/use-cases/services"
    );
    const smokeFixture = "local_smoke_fixture_not_an_operational_secret";
    process.env.MUSE_CONTACT_SMOKE_ENABLED = "true";
    process.env.MUSE_CONTACT_SMOKE_TOKEN_HASH = createHash("sha256")
      .update(smokeFixture)
      .digest("hex");
    const app = express();
    app.use(express.json());
    app.post("/:id/muse-intent", museIntent);
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    let smoke: { ticket_id: string };
    try {
      const call = (header: string) =>
        fetch("http://127.0.0.1:" + address.port + "/" + professional + "/muse-intent", {
          method: "POST",
          headers: { "content-type": "application/json", "x-muse-smoke": header },
          body: JSON.stringify({
            visitor_id: identity.visitorId,
            session_id: identity.sessionId,
            measurement_allowed: true,
            guest_token: guest,
          }),
        });
      assert.equal((await call("wrong")).status, 403);
      const response = await call(smokeFixture);
      assert.equal(response.status, 200);
      smoke = ((await response.json()) as { data: { ticket_id: string } }).data;
      const responseClick = await contactClick({
        p: { id: professional },
        b: {
          measurement_allowed: true,
          contact_confirmed: true,
          visitor_id: identity.visitorId,
          muse_guest_token: guest,
          muse_snapshot: JSON.stringify({
            ticket_id: smoke.ticket_id,
            event_id: randomUUID(),
            session_id: identity.sessionId,
            path: "/psicologos",
            click_ids: null,
          }),
        },
      });
      assert.equal(responseClick.status, 200);
      assert.ok("data" in responseClick && responseClick.data);
      assert.equal(responseClick.data.contact_request_id, null);
      assert.equal(responseClick.data.muse_smoke, true);
    } finally {
      server.close();
      await once(server, "close");
    }

    assert.ok(smoke);
    const smoked = await run(smoke.ticket_id);
    assert.equal(smoked.id, null);
    assert.equal(smoked.smoke, true);
    assert.equal(await db.contact_request.count({ where: { psychologist_id: professional } }), 1);
    assert.equal(
      await db.ai_contact_snapshot.count({ where: { professional_id: professional } }),
      1,
    );
    assert.deepEqual(
      await db.$queryRaw`SELECT count(*)::int AS n FROM ai_contact_smoke WHERE ticket_id=${smoke.ticket_id}`,
      [{ n: 1 }],
    );
    await db.$executeRaw`UPDATE ai_contact_tickets SET expires_at=clock_timestamp()-interval '1 second' WHERE id=${ticket.ticket_id}`;
    assert.equal((await run(ticket.ticket_id)).id, null);
    // Retention removes evidence, never reclassifies its existing contact as legacy.
    await db.ai_contact_snapshot.update({
      where: { contact_id: pair[0].id },
      data: { received_at: new Date(Date.now() - 31 * 86400000) },
    });
    assert.deepEqual(
      await db.$queryRaw`SELECT count(*)::int AS n FROM ai_contact_active WHERE contact_id=${pair[0].id}`,
      [{ n: 0 }],
    );
    const dry = await purgeContactSnapshots(db);
    assert.equal(dry.dry_run, true);
    assert.ok(dry.eligible >= 1);
    assert.equal(
      await db.ai_contact_snapshot.count({ where: { professional_id: professional } }),
      1,
    );
    const purged = await purgeContactSnapshots(db, true);
    assert.ok(purged.deleted >= 1);
    assert.deepEqual(
      await db.$queryRaw`SELECT muse_canonical FROM contact_requests WHERE id=${pair[0].id}`,
      [{ muse_canonical: true }],
    );
    assert.equal((await run(ticket.ticket_id)).id, null);
    const fresh = await issue();
    assert.ok(fresh);
    const freshContact = await run(fresh.ticket_id);
    assert.ok(freshContact.id);
    const today = localTimestamp(new Date()).slice(0, 10);
    const tomorrow = new Date(Date.parse(today + "T12:00:00Z") + 86400000)
      .toISOString()
      .slice(0, 10);
    const result = await new AnalyticsRepository().read(
      today,
      tomorrow,
      new Date().toISOString(),
      null,
      100,
      "canonical",
    );
    assert.equal(result.rows.filter((r) => r.psychologist_code === professional).length, 1);
    const legacy = await new AnalyticsRepository().read(
      today,
      tomorrow,
      new Date().toISOString(),
      null,
      100,
      "legacy_contacts",
    );
    assert.equal(legacy.rows.filter((r) => r.psychologist_code === professional).length, 0);
    // Hold the permission row while revocation starts: it must wait, then erase the committed snapshot.
    let release!: () => void;
    let locked!: () => void;
    const hold = new Promise<void>((r) => {
      release = r;
    });
    const ready = new Promise<void>((r) => {
      locked = r;
    });
    const inFlightTicket = await issue();
    assert.ok(inFlightTicket);
    const writing = db.$transaction(async (tx) => {
      assert.ok(await contactPermission(tx, null, guest));
      locked();
      await hold;
      return canonicalContact(
        tx,
        {
          ...identity,
          allowed: true,
          raw: JSON.stringify({
            ticket_id: inFlightTicket.ticket_id,
            event_id: randomUUID(),
            session_id: identity.sessionId,
            path: "/psicologos",
            click_ids: null,
          }),
        },
        () => create(tx),
      );
    });
    await ready;
    let revoked = false;
    const revoking = guestRepo.revokeGuest(guest).then(() => {
      revoked = true;
    });
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(revoked, false);
    release();
    assert.ok((await writing).id);
    await revoking;
    assert.equal(
      await db.ai_contact_snapshot.count({ where: { professional_id: professional } }),
      0,
    );
    assert.equal(await issue(), null);
    assert.equal((await run(fresh.ticket_id)).id, null);
    assert.deepEqual(
      await db.$queryRaw`SELECT count(*)::int AS n FROM ai_contact_smoke WHERE ticket_id=${smoke.ticket_id}`,
      [{ n: 0 }],
    );
    // More than one batch must be drained without silent truncation.
    await db.$executeRaw`INSERT INTO contact_requests(id,psychologist_id,updated_at) SELECT ${professional}||'-batch-'||n,${professional},now() FROM generate_series(1,501) n`;
    await db.$executeRaw`INSERT INTO ai_contact_snapshot(contact_id,event_key,professional_id,session_key,visitor_key,attribution,click_ids,traffic,consent_coverage,received_at)
      SELECT id,id,${professional},'fixture','fixture','{}','{}','test','fixture',now()-interval '31 days' FROM contact_requests WHERE id LIKE ${professional + "-batch-%"}`;
    assert.equal((await purgeContactSnapshots(db, true)).deleted, 500);
    assert.equal((await purgeContactSnapshots(db, true)).deleted, 1);
    await setContactControl(db, null);
    assert.equal(await issue(), null);
    assert.equal((await purgeContactSnapshots(db, true)).deleted, 0);
  } finally {
    await db.contact_request.deleteMany({ where: { psychologist_id: professional } });
    await db.user.deleteMany({ where: { id: professional } });
    await db.$executeRaw`DELETE FROM ai_contact_tickets WHERE professional_id=${professional}`;
    await db.$executeRaw`DELETE FROM marketing_guest_attributions WHERE token_hash=encode(sha256(convert_to(${"ab".repeat(32)},'UTF8')),'hex')`;
    process.env.MUSE_CONTACT_CONTROL_ENABLED = "true";
    await setContactControl(db, null);
    for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
    Object.assign(process.env, original);
    await db.$disconnect();
  }
});
