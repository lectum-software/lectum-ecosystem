import type { RequestHandler } from "express";
import { z } from "zod";
import { send } from "@/helpers/return";
import { error } from "@/helpers/translate";
import { importSchema } from "@/modules/editorial-publishing/policy";

export const cancelSchema = z
  .object({
    source_id: z
      .string()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9_-]+$/),
    revision: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export const listSchema = z
  .object({
    after_id: z.string().min(1).max(120).optional(),
    source_id: z
      .string()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9_-]+$/)
      .optional(),
  })
  .strict();
const validate =
  (schema: z.ZodType, source: "body" | "query"): RequestHandler =>
  (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) return send(res, { status: 400, ...error("editorial_invalid", {}) });
    res.locals.editorialInput = parsed.data;
    next();
  };
export const importValidator = validate(importSchema, "body");
export const cancelValidator = validate(cancelSchema, "body");
export const listValidator = validate(listSchema, "query");
