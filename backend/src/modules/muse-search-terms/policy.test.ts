import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareTerms, termPeriod } from "./policy";

const now = new Date("2026-12-29T12:00:00Z");
const row = {
  campaign_id: "123",
  term: "psicologo online",
  impressions: 100,
  clicks: 5,
  cost_micros: "10000000",
  conversions: 1,
};
const input = {
  schema_version: "1.0",
  source: "google_ads_aggregate",
  period_start: "2026-12-14",
  resolution: "week",
  currency: "BRL",
  timezone: "America/Sao_Paulo",
  conversion_action_id: "456",
  conversion_verified: true,
  rows: [row],
};
test("weekly threshold, suppression totals, PII exclusion and unknown conversion stay separate", () => {
  const result = prepareTerms(
    {
      ...input,
      conversion_verified: false,
      rows: [
        row,
        { ...row, term: "terapia online", clicks: 4 },
        { ...row, term: "nome@exemplo.com" },
      ],
    },
    new Set(["psicologo online", "terapia online", "nome@exemplo.com"]),
    now,
  );
  assert.equal(result.payload.rows.length, 1);
  assert.equal(result.payload.rows[0].conversions, null);
  assert.equal(result.payload.suppressed.clicks, 4);
  assert.equal(result.payload.excluded.clicks, 5);
  assert.equal(JSON.stringify(result).includes("nome@"), false);
  assert.equal(JSON.stringify(result).includes("terapia online"), false);
  assert.equal(result.payload.retention_days, 730);
});
test("fixed 28-day boundaries, 10-click threshold, invalid/current intervals", () => {
  const period = termPeriod("2026-11-09", "28_days", now);
  assert.equal(period.threshold, 10);
  assert.equal(period.to.toISOString(), "2026-12-07T03:00:00.000Z");
  assert.throws(() => termPeriod("2026-11-16", "28_days", now));
  assert.throws(() => termPeriod("2026-12-28", "week", now));
  const r = prepareTerms(
    { ...input, period_start: "2026-11-09", resolution: "28_days", rows: [{ ...row, clicks: 9 }] },
    new Set([row.term]),
    now,
  );
  assert.equal(r.payload.rows.length, 0);
});
test("reject individual fields, duplicate cells, impossible denominators without echoing data", () => {
  for (const rows of [[{ ...row, session_id: "private" }], [row, row], [{ ...row, clicks: 101 }]]) {
    assert.throws(
      () => prepareTerms({ ...input, rows }, new Set([row.term]), now),
      (e) => e instanceof Error && !e.message.includes("private") && !e.message.includes(row.term),
    );
  }
  assert.throws(() => prepareTerms({ ...input, visitor: "private" }, new Set([row.term]), now));
});

test("28-day default and review references keep unknown text out of persisted payload", () => {
  const { resolution: _resolution, ...defaults } = input;
  const result = prepareTerms(
    {
      ...defaults,
      period_start: "2026-11-09",
      rows: [
        { ...row, clicks: 10 },
        { ...row, term: "termo ainda nao revisado" },
        { ...row, term: "nome@example.invalid" },
      ],
    },
    new Set([row.term]),
    now,
  );
  assert.equal(result.payload.resolution, "28_days");
  assert.equal(result.payload.threshold, 10);
  assert.equal(result.payload.rows.length, 1);
  assert.equal(result.payload.excluded.cells, 2);
  assert.equal(result.payload.excluded.clicks, 10);
  assert.deepEqual(result.reviewQueue, [
    { row_index: 1, reason: "not_in_exact_reviewed_catalog" },
    { row_index: 2, reason: "not_in_exact_reviewed_catalog" },
  ]);
  assert.equal(JSON.stringify(result).includes("nome@example"), false);
  assert.equal(JSON.stringify(result).includes("termo ainda"), false);
  assert.equal("reviewQueue" in result.payload, false);
});
