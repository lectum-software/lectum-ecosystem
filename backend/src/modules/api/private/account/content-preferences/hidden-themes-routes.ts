import { Router } from "express";
import { error500, send } from "@/helpers/return";
import { HiddenThemesRepository, hiddenThemeInput } from "./hidden-themes";

const routes = Router();
const repository = new HiddenThemesRepository();
routes.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});
routes.get("/", async (req, res) => {
  const userId = req.auth?.id;
  if (!userId) return send(res, { status: 401, success: false });
  try {
    return send(res, {
      success: true,
      data: { communityIds: [...(await repository.list(userId))].sort() },
    });
  } catch (error) {
    return error500(res, "hidden_themes_read", error);
  }
});
routes.put("/", async (req, res) => {
  const userId = req.auth?.id;
  if (!userId) return send(res, { status: 401, success: false });
  const parsed = hiddenThemeInput.safeParse(req.body);
  if (!parsed.success) return send(res, { status: 400, success: false });
  try {
    if (!(await repository.set(userId, parsed.data)))
      return send(res, {
        status: 409,
        success: false,
        message: "Não foi possível atualizar esta preferência.",
      });
    return send(res, { success: true, data: parsed.data });
  } catch (error) {
    return error500(res, "hidden_themes_save", error);
  }
});
export default routes;
