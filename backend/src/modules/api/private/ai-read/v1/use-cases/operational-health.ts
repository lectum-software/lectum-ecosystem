import type { PrismaClient } from "@/external/generated/prisma/client";
export type OperationalCounts = {
  deliveries: number;
  receipts: number;
  observations: number;
  closed: number;
  http_422: number;
  http_429: number;
  http_503: number;
  expired_measurements: number;
  expired_audits: number;
  expired_rollups: number;
  stale_readiness: number;
  stuck_readiness: number;
  failed_readiness: number;
  unprepared_days: number;
  stale_daily_snapshots: number;
};
export function evaluateOperationalHealth(c: OperationalCounts) {
  const alerts: Array<{
    code: string;
    severity: "warning" | "critical";
    value: number;
    threshold: number;
  }> = [];
  const add = (
    code: string,
    value: number,
    threshold: number,
    severity: "warning" | "critical" = "warning",
  ) => {
    if (value >= threshold) alerts.push({ code, value, threshold, severity });
  };
  if (c.deliveries >= 20 && c.receipts / c.deliveries < 0.8)
    alerts.push({
      code: "low_player_receipt",
      severity: "warning",
      value: c.receipts / c.deliveries,
      threshold: 0.8,
    });
  if (c.observations >= 20 && c.closed / c.observations < 0.8)
    alerts.push({
      code: "low_reliable_closure",
      severity: "warning",
      value: c.closed / c.observations,
      threshold: 0.8,
    });
  add("http_422", c.http_422, 1);
  add("http_429", c.http_429, 5);
  add("http_503", c.http_503, 1, "critical");
  add("measurement_retention_backlog", c.expired_measurements, 1);
  add("audit_retention_backlog", c.expired_audits, 1);
  add("rollup_retention_backlog", c.expired_rollups, 1);
  add("stale_readiness", c.stale_readiness, 1);
  add("stuck_readiness", c.stuck_readiness, 1);
  add("failed_readiness", c.failed_readiness, 1);
  add("unprepared_recent_days", c.unprepared_days, 1);
  add("stale_daily_snapshots", c.stale_daily_snapshots, 1);
  return {
    alerts,
    status: alerts.some((a) => a.severity === "critical")
      ? "critical"
      : alerts.length
        ? "warning"
        : "no_threshold_breach",
    receipt_coverage: {
      numerator: c.receipts,
      denominator: c.deliveries,
      rate: c.deliveries ? c.receipts / c.deliveries : null,
    },
    closure_coverage: {
      numerator: c.closed,
      denominator: c.observations,
      rate: c.observations ? c.closed / c.observations : null,
    },
    sample_sufficient: c.deliveries >= 20 && c.observations >= 20,
    counts: c,
  };
}
export async function operationalHealth(db: PrismaClient) {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      const [c] = await tx.$queryRaw<Array<OperationalCounts>>`
      WITH cohort AS (
        SELECT exposure_id FROM muse_video_deliveries
        WHERE delivered_at>=now()-interval '24 hours' AND delivered_at<now()-interval '10 minutes' AND expires_at>now()
      ), obs AS (
        SELECT m.exposure_id,m.metrics FROM muse_video_measurements m JOIN cohort c USING(exposure_id)
      )
      SELECT (SELECT count(*)::int FROM cohort) AS deliveries,
      (SELECT count(DISTINCT exposure_id)::int FROM obs) AS receipts,
      (SELECT count(*)::int FROM obs) AS observations,
      (SELECT count(*)::int FROM obs WHERE metrics->>'reliable_closure'='true') AS closed,
      (SELECT count(*)::int FROM ai_read_access WHERE created_at>now()-interval '15 minutes' AND status=422) AS http_422,
      (SELECT count(*)::int FROM ai_read_access WHERE created_at>now()-interval '15 minutes' AND status=429) AS http_429,
      (SELECT count(*)::int FROM ai_read_access WHERE created_at>now()-interval '15 minutes' AND status=503) AS http_503,
      (SELECT count(*)::int FROM (SELECT 1 FROM muse_video_deliveries WHERE expires_at<=now() LIMIT 1001) x) AS expired_measurements,
      (SELECT count(*)::int FROM (SELECT 1 FROM ai_read_access WHERE created_at<now()-interval '90 days' LIMIT 1001) x) AS expired_audits,
      (SELECT count(*)::int FROM (SELECT 1 FROM muse_daily_runs WHERE expires_at<=now() LIMIT 1001) x) AS expired_rollups,
      (SELECT count(*)::int FROM (SELECT 1 FROM ai_content_downloads WHERE state='ready' AND (observed_at IS NULL OR observed_at<=now()-interval '24 hours') LIMIT 1001) x) AS stale_readiness,
      (SELECT count(*)::int FROM (SELECT 1 FROM ai_content_downloads WHERE state='preparing' AND (lease_until IS NULL OR lease_until<=now()) LIMIT 1001) x) AS stuck_readiness,
      (SELECT count(*)::int FROM (SELECT 1 FROM ai_content_downloads WHERE state='unavailable' AND attempts>=3 LIMIT 1001) x) AS failed_readiness,
      (SELECT count(*)::int FROM (
        SELECT DISTINCT (delivered_at AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date::text AS day
        FROM muse_video_deliveries
        WHERE delivered_at>=now()-interval '27 days' AND delivered_at<((now() AT TIME ZONE 'America/Sao_Paulo')::date AT TIME ZONE 'America/Sao_Paulo')
      ) d WHERE NOT EXISTS(SELECT 1 FROM muse_daily_runs r WHERE r.day=d.day AND r.expires_at>now())) AS unprepared_days,
      (SELECT count(*)::int FROM muse_daily_runs WHERE day>=((now() AT TIME ZONE 'America/Sao_Paulo')::date-27)::text
        AND observed_at<now()-interval '48 hours' AND expires_at>now()) AS stale_daily_snapshots`;
      return {
        schema_version: "1.0",
        checked_at: new Date().toISOString(),
        ...evaluateOperationalHealth(c),
        definition:
          "delivery_cohort_last_24h_excluding_10min;http_last_15min;backlog_counts_capped_1001",
        writer_health: null,
        writer_health_reason:
          "separate_cli_process;inspect_MUSE_OPERATIONAL_ALERT_on_each_app_instance",
        loss_total: null,
        loss_reason: "not_durably_recorded_across_processes",
        audit_failure_coverage: "DB_failure_may_prevent_audit;use_in_process_alert_logs",
        maintenance: "thresholds_are_proposals;no_cleanup_or_provider_call_performed",
      };
    },
    { isolationLevel: "RepeatableRead", timeout: 10000 },
  );
}
