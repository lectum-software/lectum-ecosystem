import { Router } from "express";
import { getLimiter } from "@/external/limiter";
import { checkCode, issue, show } from "./use-cases/controller";
import { codeCheckValidator, historyValidator } from "./validator";

const routes = Router();
routes.get("", historyValidator, show);
routes.post("/code", issue);
routes.post("/code/check", getLimiter({ window: 1, max: 20 }), codeCheckValidator, checkCode);
export default routes;
