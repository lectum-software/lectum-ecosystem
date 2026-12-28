import { z } from "zod";
import { MuseError } from "../DTOs";

const date = z.iso.datetime({ offset: true });
export const pageSchema = z
  .object({
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    updated_since: date.optional(),
    theme: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,120}$/)
      .optional(),
  })
  .strict();
export const idSchema = z.string().regex(/^[a-zA-Z0-9_-]{8,128}$/);
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new MuseError(400, "muse_invalid_request");
  return result.data;
}
export function validateSince(value: string | undefined, now = Date.now()) {
  if (value && (Date.parse(value) > now || Date.parse(value) < now - 90 * 86400000))
    throw new MuseError(400, "muse_invalid_request");
}
