import { z } from "zod";

export const visibilityPreferenceSchema = z
  .object({
    pauseId: z.string().min(1).max(100).nullable(),
    revision: z.number().int().nonnegative(),
    reason: z.enum(["full", "holiday", "other"]),
    note: z.string().trim().max(500).default(""),
    returnDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    mode: z.enum(["auto", "reminder"]),
  })
  .strict();
export type VisibilityPreference = z.infer<typeof visibilityPreferenceSchema>;
export const reasonLabels = { full: "Agenda cheia", holiday: "Férias", other: "Outro motivo" };

export function returnSchedule(input: VisibilityPreference, hiddenAt: Date, now: Date) {
  if (input.returnDate) {
    const instant = new Date(input.returnDate + "T12:00:00.000Z");
    if (
      !Number.isFinite(instant.getTime()) ||
      instant.toISOString().slice(0, 10) !== input.returnDate
    )
      throw new Error("invalid_return_date");
    // Date-only UI: execute at 09:00 America/Sao_Paulo (UTC-03).
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(now);
    if (input.returnDate <= today || instant.getTime() - now.getTime() > 366 * 86400_000)
      throw new Error("invalid_return_date");
    return { due_at: instant, return_mode: input.mode, default_delay: false, state: "pending" };
  }
  if (input.reason === "other")
    return { due_at: null, return_mode: null, default_delay: false, state: "none" };
  return {
    due_at: new Date(hiddenAt.getTime() + 30 * 86400_000),
    return_mode: "reminder",
    default_delay: true,
    state: "pending",
  };
}

export function pausedDurationAfter(
  anchor: number,
  intervals: readonly { hidden_at: Date; resumed_at: Date | null }[],
  now: number,
) {
  return intervals.reduce(
    (total, interval) =>
      total +
      Math.max(
        0,
        Math.min(interval.resumed_at?.getTime() ?? now, now) -
          Math.max(anchor, interval.hidden_at.getTime()),
      ),
    0,
  );
}
