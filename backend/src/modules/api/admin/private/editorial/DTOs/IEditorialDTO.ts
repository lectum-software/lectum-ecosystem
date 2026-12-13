import type { z } from "zod";
import type { importSchema } from "@/modules/editorial-publishing/policy";
import type { cancelSchema, listSchema } from "../validator";
export type EditorialImportDTO = z.infer<typeof importSchema>;
export type EditorialCancelDTO = z.infer<typeof cancelSchema>;
export type EditorialListDTO = z.infer<typeof listSchema>;
