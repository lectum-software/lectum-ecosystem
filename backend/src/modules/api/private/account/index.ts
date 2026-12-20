import { Router } from "express";
import { requireReadyAccount } from "@/modules/api/middlewares/_auth";
import contentPreferences from "./content-preferences";
import {
  deleteGoogleIntent,
  destroy,
  email,
  logout,
  onboardingTips,
  password,
  security,
  updateTips,
} from "./use-cases/controller";
import {
  deleteGoogleIntentValidator,
  deleteValidator,
  emailValidator,
  onboardingTipsValidator,
  passwordValidator,
} from "./validator";
import whatsappPricing from "./whatsapp-pricing";

const routes = Router();
routes.use("/content-preferences", requireReadyAccount, contentPreferences);
routes.use("/whatsapp-pricing", requireReadyAccount, whatsappPricing);

routes.get("/security", security);
routes.get("/tips", requireReadyAccount, onboardingTips);
routes.post("/logout", logout);
routes.post("/delete/google-intent", deleteGoogleIntentValidator, deleteGoogleIntent);
routes.post("/delete", deleteValidator, destroy);
routes.put("/email", emailValidator, email);
routes.put("/password", passwordValidator, password);
routes.put("/tips", requireReadyAccount, onboardingTipsValidator, updateTips);

export default routes;
