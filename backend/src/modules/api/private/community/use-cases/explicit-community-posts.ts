import type { Request, Response } from "express";
import { error500, send } from "@/helpers/return";
import type { ICommunityPostsDTO } from "../DTOs/ICommunityDTO";
import { posts } from "./services";

export function createExplicitCommunityPostsHandler() {
  return async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "private, no-store");
    try {
      return send(
        res,
        await posts({
          p: req.p as ICommunityPostsDTO["p"],
          q: req.q as ICommunityPostsDTO["q"],
          auth: req.auth,
          guestHiddenProfessionalIds: req.auth?.id ? [] : (req.b.hiddenProfessionalIds ?? []),
        }),
      );
    } catch (error) {
      return error500(res, "community_explicit_posts", error);
    }
  };
}
