import type { Request } from "express";
import type { Principal } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";
import { type FeedGroup, FeedRepository } from "../repositories/FeedRepository";
import { parse } from "../validator";
import { civilInterval } from "../validator/analytics";
import { feedSchema } from "../validator/feed";
export const feedSummary = (group: FeedGroup) => async (req: Request, principal: Principal) => {
  const q = parse(feedSchema, req.query);
  civilInterval(q.from, q.to);
  const access = new AccessRepository();
  const { cursor, ...filters } = q;
  const state = await access.page(principal, JSON.stringify({ group, ...filters }), cursor);
  const interval = civilInterval(q.from, q.to, new Date(state.asOf));
  const result = await new FeedRepository().read(q, group, state.asOf, state.after);
  const items = result.items;
  return {
    rows: items.length,
    data: {
      items,
      group_by: group,
      timezone: "America/Sao_Paulo",
      from: q.from,
      to_exclusive: q.to,
      period_complete: !interval.partial,
      includes_current_partial_day: interval.partial,
      delivery_cutoff: state.asOf,
      measurements_read_at: new Date().toISOString(),
      consistency: "repeatable_read_per_page; current_observations_and_outcomes; refresh_all_pages",
      historical_coverage: "recorded_evidence_only; expired_evidence_excluded; no_backfill",
      period_definition: "delivery_cohort; observations_and_linked_outcomes_current_at_page_read",
      linked_result_definition:
        "Recorded delivery/exposure link, not proof of effective exposure or causality.",
      unique_duration_definition:
        "Union within each observation, summed across observations; not unique people.",
      session_sequence: "out_of_scope",
      page: {
        limit: q.limit,
        next_cursor: result.more
          ? await access.next(principal, { ...state, after: items.at(-1)!.id })
          : null,
      },
    },
  };
};
