import type { Request } from "express";
import prisma from "@/modules/muse-capture/database";
import { safePath } from "@/modules/muse-capture/policy";
import type { Principal } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";
import { AnalyticsRepository } from "../repositories/AnalyticsRepository";
import { parse } from "../validator";
import { analyticsSchema, civilInterval } from "../validator/analytics";
export async function whatsappClicks(req: Request, principal: Principal) {
  const q = parse(analyticsSchema, req.query);
  const interval = civilInterval(q.from, q.to);
  const access = new AccessRepository();
  const state = await access.page(
    principal,
    JSON.stringify({ from: q.from, to: q.to, limit: q.limit, series: q.series }),
    q.cursor,
  );
  const result = await new AnalyticsRepository().read(
    q.from,
    q.to,
    state.asOf,
    state.after,
    q.limit,
    q.series,
  );
  const lifecycle =
    await prisma.$queryRaw`SELECT kind,at,deadline,affected FROM ai_contact_lifecycle WHERE at>=${new Date(Date.now() - 31 * 86400000)} ORDER BY at,id LIMIT 1001`;
  const selected = result.rows.slice(0, q.limit);
  await access.check(state);
  const items = selected.map((r) => ({
    ...r,
    page: safePath(r.page),
    occurred_at: localTimestamp(r.occurred_at),
  }));
  const cursor =
    result.rows.length > q.limit
      ? await access.next(principal, {
          ...state,
          after: JSON.stringify({
            at: selected.at(-1)!.occurred_at.toISOString(),
            id: selected.at(-1)!.event_ref,
          }),
        })
      : null;
  return {
    rows: items.length,
    data: {
      items,
      summary: result.summary,
      primary_series: q.series,
      definition: "Clique não comprova mensagem enviada, conversa iniciada ou lead qualificado.",
      timezone: "America/Sao_Paulo",
      data_as_of: state.asOf,
      watermark: state.revision,
      period_complete: !interval.partial,
      coverage: {
        consent: "observed_only; unmeasured_population_unknown",
        historical_exclusions: "unknown",
        historical_attribution: "not_reconstructed",
        retention_days: 30,
        lifecycle,
        lifecycle_limit: 1001,
        lifecycle_truncated: Array.isArray(lifecycle) && lifecycle.length === 1001,
        zero_semantics: "zero_observed_records_not_proof_of_no_activity",
        retention_cutoff: new Date(Date.now() - 30 * 86400000).toISOString(),
      },
      page: { next_cursor: cursor, limit: q.limit },
    },
  };
}
export function localTimestamp(date: Date) {
  const f = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "longOffset",
  });
  const parts = Object.fromEntries(f.formatToParts(date).map((p) => [p.type, p.value]));
  const offset = parts.timeZoneName.replace("GMT", "").replace("\u2212", "-") || "+00:00";
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${offset}`;
}
