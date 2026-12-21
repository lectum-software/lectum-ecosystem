import { Router } from "express";
import { error500, send } from "@/helpers/return";
import hiddenProfessionals from "./hidden-professionals-routes";
import { parseThemePreferenceInput } from "./policy";
import { readThemePreferences, saveThemePreferences } from "./repository";

const routes = Router();
routes.use("/hidden-professionals", hiddenProfessionals);
routes.get("/", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const userId = req.auth?.id;
  if (!userId) return send(res, { status: 401, success: false });
  try {
    return send(res, { success: true, data: await readThemePreferences(userId) });
  } catch (error) {
    return error500(res, "content_preferences_read", error);
  }
});
routes.put("/", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const userId = req.auth?.id;
  if (!userId) return send(res, { status: 401, success: false });
  const input = parseThemePreferenceInput(req.body);
  if (!input)
    return send(res, {
      status: 400,
      success: false,
      message: "Confira sua seleção de comunidades.",
    });
  try {
    const result = await saveThemePreferences(userId, input);
    if (!result)
      return send(res, {
        status: 409,
        success: false,
        message: "As comunidades mudaram. Confira sua seleção.",
      });
    return send(res, { success: true, data: result });
  } catch (error) {
    return error500(res, "content_preferences_save", error);
  }
});
export default routes;
