import { Router } from "express";
import { cancel, cancelReferral, grant, revoke, show, showReferral } from "./use-cases/controller";
import {
  cancelReferralValidator,
  cancelValidator,
  grantValidator,
  revokeValidator,
  showValidator,
} from "./validator";

const routes = Router();

routes.get("/:id/billing", showValidator, show);
routes.get("/:id/billing/referral", showValidator, showReferral);
routes.post("/:id/billing/referral/cancel", cancelReferralValidator, cancelReferral);
routes.post("/:id/billing/grant-courtesy", grantValidator, grant);
routes.post("/:id/billing/revoke-courtesy", revokeValidator, revoke);
routes.post("/:id/billing/subscription/cancel", cancelValidator, cancel);

export default routes;
