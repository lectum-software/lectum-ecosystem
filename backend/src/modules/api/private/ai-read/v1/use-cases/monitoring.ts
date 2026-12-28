import type { Request } from "express";
import { MuseError, type Principal } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";
import { MonitoringRepository } from "../repositories/MonitoringRepository";
import { idSchema, parse } from "../validator";
import {
  monitoringDetailSchema,
  monitoringPeriods,
  monitoringSchema,
} from "../validator/monitoring";

import { monitoringMatches } from "./monitoring-filters";

const consistency = {
  mode: "repeatable_read_per_page_live_between_pages",
  refresh: "full_scan_required_no_updated_since",
  removal: "apply_unavailable_items_and_reconcile_missing_codes_only_after_complete_scan",
  profile_and_subscription: "current_state_at_page_observed_at",
};
export async function listMonitoring(req: Request, principal: Principal) {
  const q = parse(monitoringSchema, req.query);
  const access = new AccessRepository();
  const { cursor, ...filters } = q;
  const state = await access.page(
    principal,
    JSON.stringify({ route: "monitoring", ...filters }),
    cursor,
  );
  const periods = monitoringPeriods(state.asOf, q.period_days, q.include_today);
  const result = await new MonitoringRepository().read(state.after, state.asOf, q.limit, periods);
  const items = result.items.filter((item) => monitoringMatches(item, q));
  const next = result.more ? await access.next(principal, { ...state, after: result.after }) : null;
  return {
    rows: items.length,
    data: {
      items,
      candidates_scanned: result.items.length,
      pagination_definition:
        "limit_bounds_candidates; filtered_pages_may_be_empty; follow_cursor_until_null",
      periods,
      scan_started_at: state.asOf,
      page_observed_at: result.observedAt,
      consistency,
      page: { next_cursor: next, limit: q.limit },
      complete: next === null,
    },
  };
}
export async function detailMonitoring(req: Request, _principal: Principal) {
  const q = parse(monitoringDetailSchema, req.query);
  const id = parse(idSchema, req.params.psychologist_code);
  const asOf = new Date().toISOString();
  const periods = monitoringPeriods(asOf, q.period_days, q.include_today);
  const result = await new MonitoringRepository().read(null, asOf, 1, periods, id);
  if (!result.items.length) throw new MuseError(404, "muse_not_found");
  return {
    rows: 1,
    data: { item: result.items[0], periods, page_observed_at: result.observedAt, consistency },
  };
}
