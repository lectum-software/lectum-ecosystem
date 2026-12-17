import { z } from "zod";
import { validator } from "@/utils/validator";
export const codeCheckValidator = validator({
  body: [{ key: "code", custom: z.string().trim().min(1).max(16) }],
});
export const historyValidator = validator({
  query: [
    { key: "history_only", custom: z.literal("true"), optional: true },
    { key: "page", custom: z.coerce.number().int().min(1).max(10000), optional: true },
    { key: "filter", custom: z.enum(["all", "pending", "earned", "closed"]), optional: true },
  ],
});
