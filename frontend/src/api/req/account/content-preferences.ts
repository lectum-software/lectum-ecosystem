import { handleReq } from "@/api/handle";

export type SavedThemePreferences = {
  action: "unselected" | "select" | "skip";
  communityIds: string[];
};
export type ThemePreferenceUpdate = {
  action: "select" | "skip";
  communityIds: string[];
};

export const readThemePreferences = () =>
  handleReq<SavedThemePreferences>({
    url: "/api/private/account/content-preferences",
    method: "GET",
    hideError: true,
    signOutOnUnauthorized: false,
  });
export const saveThemePreferences = (body: ThemePreferenceUpdate) =>
  handleReq<SavedThemePreferences>({
    url: "/api/private/account/content-preferences",
    method: "PUT",
    body,
    hideError: true,
    signOutOnUnauthorized: false,
  });
