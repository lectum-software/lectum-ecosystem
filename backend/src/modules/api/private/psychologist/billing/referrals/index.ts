import { Router } from "express";
import { issue, show } from "./use-cases/controller";
import { historyValidator } from "./validator";

const routes = Router();
routes.get("", historyValidator, show);
routes.post("/code", issue);
export default routes;
