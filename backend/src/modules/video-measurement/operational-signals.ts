export type MuseSignal =
  | "analytics_resource_pressure"
  | "feed_resource_pressure"
  | "daily_resource_pressure"
  | "delivery_failed"
  | "delivery_dropped"
  | "measurement_failed"
  | "measurement_rejected"
  | "http_422"
  | "http_429"
  | "http_503";
const counts: Partial<Record<MuseSignal, number>> = {};
const last: Partial<Record<MuseSignal, number>> = {};
const startedAt = new Date().toISOString();
export function recordMuseSignal(code: MuseSignal) {
  counts[code] = (counts[code] ?? 0) + 1;
  const now = Date.now();
  if (process.env.MUSE_OPERATIONAL_ALERTS_ENABLED !== "true" || now - (last[code] ?? 0) < 60000)
    return;
  last[code] = now;
  // Fixed allowlisted fields only; never request headers, body, identifiers or exceptions.
  console.warn(
    "[MUSE_OPERATIONAL_ALERT]",
    JSON.stringify({
      code,
      count: counts[code],
      process_started_at: startedAt,
      basis: "process_lifetime",
    }),
  );
}
export function museSignalSnapshot() {
  return {
    started_at: startedAt,
    counts: { ...counts },
    basis: "current_process_only;resets_on_restart;not_total_loss",
  };
}
