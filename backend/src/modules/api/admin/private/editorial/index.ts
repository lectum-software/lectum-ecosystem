import { Router } from "express";
import multer from "@/config/multer";
import { authorize, avatar, cancel, importBatch, list } from "./use-cases/controller";

import { cancelValidator, importValidator, listValidator } from "./validator";

const routes = Router();
routes.use(authorize);
routes.get("/schedules", listValidator, list);
routes.post("/schedules/import", importValidator, importBatch);
routes.post("/schedules/cancel", cancelValidator, cancel);
routes.post(
  "/avatars",
  multer({
    feature: "editorial",
    single: "avatar",
    allowed: ["image/jpeg", "image/png", "image/webp"],
    size: 5,
  }),
  avatar,
);
export default routes;
