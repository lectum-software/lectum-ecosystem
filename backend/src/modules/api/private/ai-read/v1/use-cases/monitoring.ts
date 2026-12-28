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

const consistency = {
  mode: "repeatable_read_per_page_live_between_pages",
  refresh: "full_scan_required_no_updated_since",
  removal: "apply_unavailable_items_and_reconcile_missing_codes_only_after_complete_scan",
  profile_and_subscription: "current_state_at_page_observed_at",
};
export async function listMonitoring(req: Request, principal: Principal) {
  const q = parse(monitoringSchema, req.query);
  const access = new AccessRepository();
  const state = await access.page(
    principal,
    JSON.stringify({ route: "monitoring", period_days: q.period_days, limit: q.limit }),
    q.cursor,
  );
  const periods = monitoringPeriods(state.asOf, q.period_days);
  const result = await new MonitoringRepository().read(state.after, state.asOf, q.limit, periods);
  const next = result.more ? await access.next(principal, { ...state, after: result.after }) : null;
  return {
    rows: result.items.length,
    data: {
      items: result.items,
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
  const periods = monitoringPeriods(asOf, q.period_days);
  const result = await new MonitoringRepository().read(null, asOf, 1, periods, id);
  if (!result.items.length) throw new MuseError(404, "muse_not_found");
  return {
    rows: 1,
    data: { item: result.items[0], periods, page_observed_at: result.observedAt, consistency },
  };
}
