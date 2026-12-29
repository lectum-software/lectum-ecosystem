import { z } from "zod";

const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const row = z
  .object({
    campaign_id: z.string().regex(/^[0-9]{1,20}$/),
    term: z.string().trim().min(1).max(150),
    impressions: count,
    clicks: count,
    cost_micros: z.string().regex(/^[0-9]{1,20}$/),
    conversions: z.number().finite().nonnegative().nullable(),
  })
  .strict();
const schema = z
  .object({
    schema_version: z.literal("1.0"),
    source: z.literal("google_ads_aggregate"),
    period_start: z.iso.date(),
    resolution: z.enum(["week", "28_days"]).default("28_days"),
    currency: z.literal("BRL"),
    timezone: z.literal("America/Sao_Paulo"),
    conversion_action_id: z.string().regex(/^[0-9]{1,20}$/),
    conversion_verified: z.boolean(),
    rows: z.array(row).max(100000),
  })
  .strict();
export type TermCell = z.infer<typeof row>;
const anchor = Date.parse("2026-01-05T03:00:00Z");
const DAY = 86400000;
export function termPeriod(start: string, resolution: "week" | "28_days", now: Date) {
  const lo = Date.parse(`${start}T03:00:00Z`);
  const offset = (lo - anchor) / DAY;
  const days = resolution === "week" ? 7 : 28;
  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset % days !== 0 ||
    lo + days * DAY > now.getTime()
  )
    throw new Error("search_terms_invalid_closed_period");
  return {
    from: new Date(lo),
    to: new Date(lo + days * DAY),
    block: new Date(anchor + Math.floor(offset / 28) * 28 * DAY).toISOString().slice(0, 10),
    expires: new Date(lo + (days + 730) * DAY),
    threshold: days === 7 ? 5 : 10,
  };
}
export function safeReviewedTerm(term: string, reviewed: ReadonlySet<string>) {
  // Format is only a first barrier; a human-reviewed exact catalog is mandatory.
  return (
    reviewed.has(term) &&
    /^[\p{L} ]{2,150}$/u.test(term) &&
    !/\b(cpf|crp|telefone|whatsapp|email|e mail|endereco|endereço|instagram|paciente)\b/i.test(term)
  );
}
export function prepareTerms(input: unknown, reviewed: ReadonlySet<string>, now = new Date()) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error("search_terms_invalid_aggregate"); // Never echo inputs.
  const data = result.data,
    period = termPeriod(data.period_start, data.resolution, now);
  if (period.expires <= now) throw new Error("search_terms_expired");
  const cells = new Map<string, TermCell>();
  for (const r of data.rows) {
    if (r.clicks > r.impressions) throw new Error("search_terms_inconsistent_counts");
    const key = JSON.stringify([r.campaign_id, r.term]);
    if (cells.has(key)) throw new Error("search_terms_duplicate_cell");
    cells.set(key, r);
  }
  const zero = () => ({
    impressions: 0,
    clicks: 0,
    cost_micros: "0",
    conversions: null as number | null,
  });
  const incompleteConversions = new WeakSet<object>();
  const suppressed = zero(),
    excluded = zero();
  function add(total: ReturnType<typeof zero>, r: TermCell) {
    total.impressions += r.impressions;
    total.clicks += r.clicks;
    if (!Number.isSafeInteger(total.impressions) || !Number.isSafeInteger(total.clicks))
      throw new Error("search_terms_count_overflow");
    total.cost_micros = (BigInt(total.cost_micros) + BigInt(r.cost_micros)).toString();
    if (r.conversions === null) incompleteConversions.add(total);
    if (data.conversion_verified && r.conversions !== null)
      total.conversions = (total.conversions ?? 0) + r.conversions;
  }
  // References only: operator resolves these against the private source file.
  const reviewQueue: Array<{ row_index: number; reason: string }> = [];
  const visible: TermCell[] = [];
  let excludedCells = 0,
    suppressedCells = 0;
  let rowIndex = 0;
  for (const r of cells.values()) {
    const sourceIndex = rowIndex++;
    if (!reviewed.has(r.term))
      reviewQueue.push({ row_index: sourceIndex, reason: "not_in_exact_reviewed_catalog" });
    if (!safeReviewedTerm(r.term, reviewed)) {
      add(excluded, r);
      excludedCells++;
      continue;
    }
    if (r.clicks < period.threshold) {
      add(suppressed, r);
      suppressedCells++;
      continue;
    }
    visible.push({ ...r, conversions: data.conversion_verified ? r.conversions : null });
  }
  visible.sort(
    (a, b) => a.campaign_id.localeCompare(b.campaign_id) || a.term.localeCompare(b.term),
  );
  return {
    reviewQueue,
    period,
    payload: {
      schema_version: "1.0",
      source: data.source,
      resolution: data.resolution,
      period_start: data.period_start,
      to_exclusive: period.to.toISOString(),
      timezone: data.timezone,
      currency: data.currency,
      conversion_action_id: data.conversion_action_id,
      conversion_verified: data.conversion_verified,
      conversion_definition: "google_attributed_whatsapp_click;not_internal_qualified_lead",
      conversion_unavailable_reason: data.conversion_verified
        ? null
        : "provider_conversion_not_verified",
      threshold: period.threshold,
      retention_days: 730,
      rows: visible,
      suppressed: {
        ...suppressed,
        conversions: incompleteConversions.has(suppressed) ? null : suppressed.conversions,
        cells: suppressedCells,
      },
      excluded: {
        ...excluded,
        conversions: incompleteConversions.has(excluded) ? null : excluded.conversions,
        cells: excludedCells,
      },
      coverage: "provider_reported_only;provider_omissions_unknown;no_join_to_lectum_sessions",
    },
  };
}
