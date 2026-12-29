import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

test("analytics SQL cursor retains 1502 groups and exact global/campaign distinct counts", {
  skip: process.env.MUSE_DB_TEST !== "true",
  timeout: 60000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("./database");
  const { AnalyticsRepository } = await import(
    "@/modules/api/private/ai-read/v1/repositories/AnalyticsRepository"
  );
  const prefix = randomUUID(),
    id = "scale-" + prefix;
  const start = "2026-01-01",
    end = "2026-01-02",
    asOf = "2026-01-03T00:00:00Z";
  const at = new Date("2026-01-01T15:00:00Z");
  try {
    assert.equal(
      await db.ai_contact_snapshot.count({
        where: { received_at: { gte: new Date(start), lt: new Date("2026-01-03") } },
      }),
      0,
    );
    await db.user.create({
      data: { id, name: "Scale fixture", email: prefix + "@example.invalid", role: "psicologo" },
    });
    // Every campaign receives three clicks, but only two session/professional/day uniques.
    // All campaigns share sessions: summing group uniques would wrongly yield 3004 instead of 2.
    for (let base = 0; base < 1502; base += 100) {
      const contacts = [],
        snapshots = [];
      for (let i = base; i < Math.min(base + 100, 1502); i++) {
        for (let j = 0; j < 3; j++) {
          const contactId = prefix + "-" + i + "-" + j;
          contacts.push({
            id: contactId,
            psychologist_id: id,
            channel: "whatsapp",
            createdAt: at,
          });
          snapshots.push({
            contact_id: contactId,
            event_key: contactId,
            professional_id: id,
            session_key: j === 2 ? "second" : "first",
            visitor_key: "fixture",
            attribution:
              i === 1500
                ? {}
                : {
                    utm_source: "meta",
                    utm_medium: "paid_social",
                    utm_campaign: i === 1501 ? "" : "campaign_" + i.toString().padStart(4, "0"),
                  },
            click_ids: {},
            traffic: "unclassified",
            consent_coverage: "fixture",
            received_at: at,
          });
        }
      }
      await db.contact_request.createMany({ data: contacts });
      await db.ai_contact_snapshot.createMany({ data: snapshots });
    }
    const repo = new AnalyticsRepository(),
      began = performance.now();
    const result = await repo.read(start, end, asOf, null, 1, "canonical");
    const summary = result.summary as unknown as {
      canonical: { total_clicks: number; unique_session_professional_day: number };
      canonical_by_campaign: Array<{
        utm_campaign: string | null;
        total_clicks: number;
        unique_session_professional_day: number;
      }>;
    };
    assert.equal(result.rows.length, 2);
    assert.equal(summary.canonical.total_clicks, 4506);
    assert.equal(summary.canonical.unique_session_professional_day, 2);
    assert.equal(summary.canonical_by_campaign.length, 1502);
    assert.equal(new Set(summary.canonical_by_campaign.map((r) => r.utm_campaign)).size, 1502);
    assert.ok(
      summary.canonical_by_campaign.every(
        (r) => r.total_clicks === 3 && r.unique_session_professional_day === 2,
      ),
    );
    assert.ok(summary.canonical_by_campaign.some((r) => r.utm_campaign === null));
    assert.ok(summary.canonical_by_campaign.some((r) => r.utm_campaign === ""));
    const second = await repo.read(
      start,
      end,
      asOf,
      JSON.stringify({
        at: result.rows[0].occurred_at.toISOString(),
        id: result.rows[0].event_ref,
      }),
      1,
      "canonical",
    );
    assert.notEqual(second.rows[0].event_ref, result.rows[0].event_ref);
    assert.deepEqual(second.summary, result.summary);
    console.log(
      JSON.stringify({
        groups: 1502,
        clicks: 4506,
        queries: 2,
        elapsed_ms: Math.round(performance.now() - began),
      }),
    );
  } finally {
    await db.ai_contact_snapshot.deleteMany({ where: { professional_id: id } });
    await db.contact_request.deleteMany({ where: { psychologist_id: id } });
    await db.user.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});
