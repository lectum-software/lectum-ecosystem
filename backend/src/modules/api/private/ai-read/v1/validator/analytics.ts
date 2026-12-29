import { z } from "zod";
import { MuseError } from "../DTOs";
export const analyticsSchema = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    series: z.enum(["canonical", "legacy_contacts", "legacy_analytics"]).default("canonical"),
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
  })
  .strict();
export function civilInterval(from: string, to: string, now = new Date()) {
  const valid = (s: string) => {
    const d = new Date(`${s}T00:00:00Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
  };
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  if (!valid(from) || !valid(to) || days < 1 || days > 31 || to > tomorrow || from > today)
    throw new MuseError(400, "muse_invalid_request");
  return { partial: to > today, today };
}
