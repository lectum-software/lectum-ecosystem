import { z } from "zod";
export const feedSchema = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    surface: z
      .string()
      .regex(/^[a-z0-9_-]{1,80}$/)
      .optional(),
    community: z
      .string()
      .regex(/^[a-z0-9-]{1,120}$/)
      .optional(),
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(10).default(5),
  })
  .strict();
export type FeedQuery = z.infer<typeof feedSchema>;
