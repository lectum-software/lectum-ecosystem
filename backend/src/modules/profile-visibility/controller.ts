import type { Request, Response } from "express";
import { error500, send } from "@/helpers/return";
import { error, msg } from "@/helpers/translate";
import { FreeProfileRepository } from "@/modules/api/private/psychologist/free-profile/repositories/FreeProfileRepository";
import { changeVisibilityPreferences } from "./preferences";

export const saveVisibilityPreferences = async (req: Request, res: Response) => {
  try {
    if (req.auth.role !== "psicologo" || !req.auth.id)
      return send(res, { status: 403, ...error("role_not_authorized", {}) });
    const status = await changeVisibilityPreferences(
      req.auth.id,
      req.body,
      req.method === "DELETE",
    );
    if (status !== 200)
      return send(res, {
        status,
        success: false,
        message:
          status === 409
            ? "A visibilidade mudou. Atualize a página antes de tentar novamente."
            : "Confira os dados de retorno e tente novamente.",
      });
    return send(res, {
      status: 200,
      ...msg("professional_profile_updated", {}),
      data: await new FreeProfileRepository().show(req.auth.id),
    });
  } catch (err) {
    return error500(res, "profile_visibility_preferences", err);
  }
};
