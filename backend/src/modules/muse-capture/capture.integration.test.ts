import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { Prisma } from "@/external/generated/prisma/client";

test("Muse canonical capture: consent, off switch, concurrent idempotency and civil-day aggregates", {
  skip: process.env.MUSE_DB_TEST !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("./database");
  const { canonicalContact } = await import("./repository");
  const { AnalyticsRepository } = await import(
    "@/modules/api/private/ai-read/v1/repositories/AnalyticsRepository"
  );
  const id = `muse-prof-${randomUUID()}`;
  const patientId = `muse-patient-${randomUUID()}`;
  const visitor = `fixture-visitor-${randomUUID()}`;
  const raw = JSON.stringify({
    event_id: randomUUID(),
    session_id: "fixture-session",
    path: `/psicologos/${id}`,
    click_ids: { gclid: true, gbraid: false, wbraid: false, fbclid: false },
  });
  const create = (tx: Prisma.TransactionClient) =>
    tx.contact_request.create({
      data: { psychologist_id: id, channel: "whatsapp" },
      select: { id: true },
    });
  const run = (allowed: boolean, rawValue = raw) =>
    db.$transaction((tx) =>
      canonicalContact(
        tx,
        {
          raw: rawValue,
          visitorId: visitor,
          professionalId: id,
          actorId: null,
          allowed,
          traffic: "unclassified",
        },
        () => create(tx),
      ),
    );
  try {
    await db.user.create({
      data: {
        id,
        name: "Public fixture",
        email: `${randomUUID()}@example.invalid`,
        role: "psicologo",
      },
    });
    process.env.MUSE_CAPTURE_PSEUDONYM_KEY = "local-test-key-not-for-production-use";
    delete process.env.MUSE_CONTACT_CAPTURE_ENABLED;
    await run(true);
    assert.equal(await db.ai_contact_snapshot.count({ where: { professional_id: id } }), 0);
    process.env.MUSE_CONTACT_CAPTURE_ENABLED = "true";
    await run(false);
    assert.equal(await db.ai_contact_snapshot.count({ where: { professional_id: id } }), 0);
    const contacts = await Promise.all([run(true), run(true)]);
    assert.equal(contacts[0].id, contacts[1].id);
    assert.equal(await db.ai_contact_snapshot.count({ where: { professional_id: id } }), 1);
    const snapshot = await db.ai_contact_snapshot.findUniqueOrThrow({
      where: { contact_id: contacts[0].id },
    });
    assert.equal(JSON.stringify(snapshot).includes(visitor), false);
    assert.equal(snapshot.consent_version, null);
    assert.equal(snapshot.consent_coverage, "client_asserted_guest_permission");
    await db.ai_contact_snapshot.update({
      where: { contact_id: contacts[0].id },
      data: { received_at: new Date("2026-12-19T02:59:59Z") },
    });
    const duplicate = await run(
      true,
      JSON.stringify({ ...JSON.parse(raw), event_id: randomUUID() }),
    );
    await db.ai_contact_snapshot.update({
      where: { contact_id: duplicate.id },
      data: { received_at: new Date("2026-12-19T02:59:59Z") },
    });
    await db.user.create({
      data: {
        id: patientId,
        name: "PRIVATE_PATIENT_CANARY",
        email: `${randomUUID()}@example.invalid`,
      },
    });
    await db.important_action_event.create({
      data: {
        visitor_id: visitor,
        session_id: "fixture-session",
        action_type: "whatsapp_click",
        target_type: "psychologist",
        target_id: patientId,
        occurred_at: new Date("2026-12-18T15:00:00Z"),
      },
    });
    const self = await run(true, JSON.stringify({ ...JSON.parse(raw), event_id: randomUUID() }));
    await db.contact_request.update({ where: { id: self.id }, data: { user_id: id } });
    await db.ai_contact_snapshot.update({
      where: { contact_id: self.id },
      data: { received_at: new Date("2026-12-18T15:00:00Z") },
    });
    const repo = new AnalyticsRepository();
    const day = await repo.read(
      "2026-12-18",
      "2026-12-19",
      "2026-12-22T00:00:00Z",
      null,
      500,
      "canonical",
    );
    assert.ok(day.rows.some((r) => r.event_ref === contacts[0].id));
    const next = await repo.read(
      "2026-12-19",
      "2026-12-20",
      "2026-12-22T00:00:00Z",
      null,
      500,
      "canonical",
    );
    assert.equal(
      next.rows.some((r) => r.event_ref === contacts[0].id),
      false,
    );
    assert.equal((day.summary as { matched_pairs: unknown }).matched_pairs, null);
    const summary = day.summary as {
      canonical: { total_clicks: number; unique_session_professional_day: number };
    };
    assert.equal(summary.canonical.total_clicks, 2);
    assert.equal((day.summary as { canonical_self_contacts: number }).canonical_self_contacts, 1);
    assert.equal(summary.canonical.unique_session_professional_day, 1);
    const first = await repo.read(
      "2026-12-18",
      "2026-12-19",
      "2026-12-22T00:00:00Z",
      null,
      1,
      "canonical",
    );
    const cursor = JSON.stringify({
      at: first.rows[0].occurred_at.toISOString(),
      id: first.rows[0].event_ref,
    });
    const second = await repo.read(
      "2026-12-18",
      "2026-12-19",
      "2026-12-22T00:00:00Z",
      cursor,
      1,
      "canonical",
    );
    assert.equal(second.rows.length, 1);
    assert.notEqual(second.rows[0].event_ref, first.rows[0].event_ref);
    const legacy = await repo.read(
      "2026-12-18",
      "2026-12-19",
      "2026-12-22T00:00:00Z",
      null,
      500,
      "legacy_analytics",
    );
    assert.equal(JSON.stringify(legacy.rows).includes(patientId), false);
    for (const origin of [
      {
        utm_source: "meta",
        utm_medium: "paid_social",
        utm_campaign: "teste_psicologos_video_sp",
        expected: "teste_psicologos_video_sp",
      },
      {
        utm_source: "instagram",
        utm_medium: "organic_social",
        utm_campaign: "bio_profile",
        expected: "bio_profile",
      },
      { utm_source: null, utm_medium: null, utm_campaign: null, expected: null },
    ]) {
      const sessionId = randomUUID();
      await db.page_view_event.create({
        data: {
          visitor_id: visitor,
          session_id: sessionId,
          path: "/",
          normalized_path: "/",
          entry_path: "/",
          is_entry: true,
          utm_source: origin.utm_source,
          utm_medium: origin.utm_medium,
          utm_campaign: origin.utm_campaign,
          utm_content: "modelo1_conheca_video",
          utm_term: "PRIVATE_TERM",
        },
      });
      const clickIds = {
        gclid: origin.utm_source === null,
        gbraid: false,
        wbraid: false,
        fbclid: origin.utm_source === "meta",
      };
      const input = JSON.stringify({
        ...JSON.parse(raw),
        event_id: randomUUID(),
        session_id: sessionId,
        click_ids: clickIds,
      });
      const click = await run(true, input);
      assert.equal((await run(true, input)).id, click.id);
      const stored = await db.ai_contact_snapshot.findUniqueOrThrow({
        where: { contact_id: click.id },
      });
      assert.equal(
        (stored.attribution as { utm_campaign: string | null }).utm_campaign,
        origin.expected,
      );
      assert.equal(JSON.stringify(stored.attribution).includes("PRIVATE_TERM"), false);
      assert.deepEqual(stored.click_ids, clickIds);
    }
  } finally {
    await db.page_view_event.deleteMany({ where: { visitor_id: visitor } });
    await db.contact_request.deleteMany({ where: { psychologist_id: id } });
    await db.important_action_event.deleteMany({ where: { visitor_id: visitor } });
    await db.user.deleteMany({ where: { id: { in: [id, patientId] } } });
    await db.$disconnect();
  }
});
