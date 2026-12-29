import type { z } from "zod";
import type { monitoringSchema } from "../validator/monitoring";

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
export function monitoringMatches(item: unknown, q: z.infer<typeof monitoringSchema>) {
  const i = record(item);
  const subscription = record(i.subscription);
  const profile = record(i.profile);
  if (q.plan && subscription.plan_slug !== q.plan) return false;
  if (q.status && subscription.status !== q.status) return false;
  if (q.incomplete_profile && profile.profile_complete !== (q.incomplete_profile === "false"))
    return false;
  const videos = record(i.publications).currently_public_videos;
  if (
    q.without_public_video &&
    (typeof videos !== "number" || (videos === 0) !== (q.without_public_video === "true"))
  )
    return false;
  const activity = record(i.last_observed_activity).at;
  if (
    q.activity_since &&
    (typeof activity !== "string" || Date.parse(activity) < Date.parse(q.activity_since))
  )
    return false;
  const canonical = record(record(record(record(i.periods).current).clicks).canonical);
  const clicks = canonical.unique_session_professional_day;
  if (
    q.canonical_clicks_min !== undefined &&
    (typeof clicks !== "number" || clicks < q.canonical_clicks_min)
  )
    return false;
  return true;
}
