import { z } from "zod";
import { localTimestamp } from "../use-cases/analytics";
export const monitoringDetailSchema = z
  .object({
    period_days: z.coerce
      .number()
      .int()
      .refine((v) => [7, 30, 90].includes(v))
      .default(30),
  })
  .strict();
export const monitoringSchema = monitoringDetailSchema
  .extend({
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(25).default(10),
  })
  .strict();
export function monitoringPeriods(asOf: string, days: number) {
  const to = localTimestamp(new Date(asOf)).slice(0, 10);
  const shift = (date: string, n: number) =>
    new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const from = shift(to, -days);
  return {
    current: { from, to },
    previous: { from: shift(from, -days), to: from },
    days,
    timezone: "America/Sao_Paulo",
    complete_civil_days: true,
  };
}
