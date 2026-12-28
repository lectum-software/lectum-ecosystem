import { z } from "zod";
import { localTimestamp } from "../use-cases/analytics";
export const monitoringDetailSchema = z
  .object({
    include_today: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    period_days: z.coerce
      .number()
      .int()
      .refine((v) => [7, 30, 90].includes(v))
      .default(30),
  })
  .strict();
export const monitoringSchema = monitoringDetailSchema
  .extend({
    plan: z
      .string()
      .regex(/^[a-z0-9_-]{1,80}$/)
      .optional(),
    status: z
      .string()
      .regex(/^[a-z0-9_-]{1,40}$/)
      .optional(),
    incomplete_profile: z.enum(["true", "false"]).optional(),
    without_public_video: z.enum(["true", "false"]).optional(),
    activity_since: z.iso.datetime({ offset: true }).optional(),
    canonical_clicks_min: z.coerce.number().int().min(0).max(1000000).optional(),
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(25).default(10),
  })
  .strict();
export function monitoringPeriods(asOf: string, days: number, includeToday = false) {
  const to = localTimestamp(new Date(asOf)).slice(0, 10);
  const shift = (date: string, n: number) =>
    new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const end = includeToday ? shift(to, 1) : to;
  const from = shift(end, -days);
  return {
    current: { from, to: end },
    previous: { from: shift(from, -days), to: from },
    days,
    timezone: "America/Sao_Paulo",
    complete_civil_days: !includeToday,
    includes_current_partial_day: includeToday,
    cutoff: asOf,
  };
}
