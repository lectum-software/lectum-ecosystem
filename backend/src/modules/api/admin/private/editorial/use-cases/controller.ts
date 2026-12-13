import type { NextFunction, Request, Response } from "express";
import { error500, send } from "@/helpers/return";
import { error } from "@/helpers/translate";
import { EditorialError } from "@/modules/editorial-publishing/policy";
import { publicFileUrl } from "@/utils/public-origin";
import { authorizeAdmin, cancelPost, importPosts, listPosts } from "./services";

const failure = (res: Response, err: unknown) =>
  err instanceof EditorialError
    ? send(res, {
        status:
          err.code === "editorial_forbidden" ? 403 : err.code === "editorial_conflict" ? 409 : 400,
        ...error(err.code, {}),
      })
    : error500(res, "editorial", err);
export const authorize = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await authorizeAdmin(req.admin?.id || "");
    next();
  } catch (err) {
    return failure(res, err);
  }
};
export const importBatch = async (req: Request, res: Response) => {
  try {
    return send(res, {
      success: true,
      data: await importPosts(req.admin?.id || "", res.locals.editorialInput),
    });
  } catch (err) {
    return failure(res, err);
  }
};
export const list = async (req: Request, res: Response) => {
  try {
    return send(res, {
      success: true,
      data: await listPosts(req.admin?.id || "", res.locals.editorialInput),
    });
  } catch (err) {
    return failure(res, err);
  }
};
export const cancel = async (req: Request, res: Response) => {
  try {
    return send(res, {
      success: true,
      data: await cancelPost(req.admin?.id || "", res.locals.editorialInput),
    });
  } catch (err) {
    return failure(res, err);
  }
};
export const avatar = (req: Request, res: Response) => {
  const key = req.file?.path;
  if (!key?.startsWith("editorial/avatar/"))
    return failure(res, new EditorialError("editorial_invalid"));
  return send(res, { success: true, data: { avatar_url: publicFileUrl(key) } });
};
