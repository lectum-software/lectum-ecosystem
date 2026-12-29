import type { Request } from "express";
import prisma from "@/modules/muse-capture/database";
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
  type Items = Awaited<ReturnType<MonitoringRepository["snapshot"]>>;
  const snapshot =
    (state.monitoringSnapshot as Items | undefined) ??
    (await new MonitoringRepository().snapshot(state.asOf, periods));
  const filtered = snapshot.filter((item) => monitoringMatches(item, q));
  const offset = state.after ? Number(state.after) : 0;
  const page = filtered.slice(offset, offset + q.limit);
  // A frozen report never overrides current account removal.
  const available = await prisma.user.findMany({
    where: {
      id: { in: page.map((item) => item.psychologist_code) },
      deleted: false,
      active: true,
      account_status: "active",
      OR: [{ psychologist_profile: null }, { psychologist_profile: { deleted: false } }],
    },
    select: { id: true },
  });
  const allowed = new Set(available.map((u) => u.id));
  const items = page.map((item) =>
    allowed.has(item.psychologist_code)
      ? item
      : {
          psychologist_code: item.psychologist_code,
          unavailable: true,
          reason: "account_unavailable",
        },
  );
  const next =
    offset + page.length < filtered.length
      ? await access.next(principal, {
          ...state,
          after: String(offset + page.length),
          monitoringSnapshot: snapshot,
        })
      : null;
  return {
    rows: items.length,
    data: {
      items,
      candidates_scanned: snapshot.length,
      pagination_definition: "limit_bounds_matching_items; frozen_scan; follow_cursor_until_null",
      periods,
      scan_started_at: state.asOf,
      page_observed_at: state.asOf,
      consistency: {
        ...consistency,
        mode: "frozen_repeatable_read_scan",
        refresh: "new_scan_after_completion",
        profile_and_subscription: "snapshot_at_scan; account_removal_rechecked",
      },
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
