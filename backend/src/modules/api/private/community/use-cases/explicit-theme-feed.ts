import type { Request, Response } from "express";
import { error500, send } from "@/helpers/return";
import { readThemePreferences } from "@/modules/api/private/account/content-preferences/repository";
import type { ICommunityFeedDTO } from "../DTOs/ICommunityDTO";
import { feed } from "./services";

export function createExplicitThemeFeedHandler(dependencies = { readThemePreferences, feed }) {
  return async (req: Request, res: Response) => {
    try {
      // Account preferences are authoritative; never import guest choices on sign-in.
      const preferences = req.auth?.id
        ? await dependencies.readThemePreferences(req.auth.id)
        : { action: "select", communityIds: req.b.themeCommunityIds ?? [] };
      const result = await dependencies.feed({
        q: req.q as ICommunityFeedDTO["q"],
        auth: req.auth,
        explicitThemeCommunityIds: preferences.action === "select" ? preferences.communityIds : [],
        guestHiddenCommunityIds: req.auth?.id ? [] : (req.b.hiddenCommunityIds ?? []),
        guestHiddenProfessionalIds: req.auth?.id ? [] : (req.b.hiddenProfessionalIds ?? []),
      });
      return send(res, result);
    } catch (error) {
      return error500(res, "community_explicit_theme_feed", error);
    }
  };
}
