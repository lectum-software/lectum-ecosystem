import type { Request } from "express";
import type { Principal } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";
import { type FeedGroup, FeedRepository } from "../repositories/FeedRepository";
import { parse } from "../validator";
import { civilInterval } from "../validator/analytics";
import { feedSchema } from "../validator/feed";
import { projectFeedMetrics } from "./feed-metrics";
export const feedSummary = (group: FeedGroup) => async (req: Request, principal: Principal) => {
  const q = parse(feedSchema, req.query);
  civilInterval(q.from, q.to);
  const access = new AccessRepository();
  const { cursor, ...filters } = q;
  const state = await access.page(principal, JSON.stringify({ group, ...filters }), cursor);
  const interval = civilInterval(q.from, q.to, new Date(state.asOf));
  const result = await new FeedRepository().read(q, group, state.asOf, state.after);
  const items = result.items.map(({ id, rows }) => {
    const dimensions = new Map<string, { metadata: object; deliveries: number }>();
    for (const r of rows) {
      const metadata = {
        surface: r.surface,
        community: r.community_slug,
        theme: null,
        position: r.position,
        fold: r.fold,
        reason: r.reason,
        algorithm_version: r.algorithm_version,
        policy_version: r.policy_version,
      };
      const key = JSON.stringify(metadata);
      const existing = dimensions.get(key);
      dimensions.set(key, { metadata, deliveries: (existing?.deliveries ?? 0) + 1 });
    }
    return {
      id,
      ...projectFeedMetrics(rows),
      dimensions: [...dimensions.values()],
      dimension_unavailability: {
        theme: "not_recorded_authoritatively",
        position_fold: "null_where_surface_does_not_record",
      },
    };
  });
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
