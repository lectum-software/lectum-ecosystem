import { Router } from "express";
import { error500, send } from "@/helpers/return";
import hiddenProfessionals from "./hidden-professionals-routes";
import hiddenThemes from "./hidden-themes-routes";
import {
  parseThemeInterestInput,
  parseThemePreferenceInput,
  parseThemeSelectionInput,
} from "./policy";
import {
  addThemeInterest,
  readThemePreferences,
  replaceThemePreferences,
  saveThemePreferences,
} from "./repository";

const routes = Router();
routes.use("/hidden-professionals", hiddenProfessionals);
routes.use("/hidden-themes", hiddenThemes);
routes.put("/theme-selection", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const userId = req.auth?.id;
  if (!userId) return send(res, { status: 401, success: false });
  const input = parseThemeSelectionInput(req.body);
  if (!input) return send(res, { status: 400, success: false });
  try {
    const result = await replaceThemePreferences(userId, input);
    if (!result)
      return send(res, {
        status: 409,
        success: false,
        message: "Não foi possível atualizar esta preferência. Confira sua seleção de comunidades.",
      });
    return send(res, { success: true, data: result });
  } catch (error) {
    return error500(res, "content_theme_selection_save", error);
  }
});
routes.put("/theme-interest", async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const userId = req.auth?.id;
  if (!userId) return send(res, { status: 401, success: false });
  const input = parseThemeInterestInput(req.body);
  if (!input) return send(res, { status: 400, success: false });
  try {
    const result = await addThemeInterest(userId, input.communityId);
    if (!result)
      return send(res, {
        status: 409,
        success: false,
        message: "Não foi possível atualizar esta preferência. Confira sua seleção de comunidades.",
      });
    return send(res, { success: true, data: result });
  } catch (error) {
    return error500(res, "content_theme_interest_save", error);
  }
});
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
