import axios from "axios";
import { handleReq } from "@/api/handle";

const guardedConfig = (assertOwner?: () => void) => {
  const transforms = axios.defaults.transformRequest;
  return {
    transformRequest: [
      ...(Array.isArray(transforms) ? transforms : transforms ? [transforms] : []),
      (data: unknown) => {
        // Check after async authentication interceptors, just before dispatch.
        assertOwner?.();
        return data;
      },
    ],
  };
};

export type SavedThemePreferences = {
  action: "unselected" | "select" | "skip";
  communityIds: string[];
};
export type ThemePreferenceUpdate = {
  action: "select" | "skip";
  communityIds: string[];
};

export const readThemePreferences = (signal?: AbortSignal, assertOwner?: () => void) =>
  handleReq<SavedThemePreferences>({
    url: "/api/private/account/content-preferences",
    method: "GET",
    config: { ...guardedConfig(assertOwner), signal },
    hideError: true,
    signOutOnUnauthorized: false,
  });
export const addThemeInterest = (communityId: string, assertOwner: () => void) =>
  handleReq<SavedThemePreferences>({
    url: "/api/private/account/content-preferences/theme-interest",
    method: "PUT",
    body: { communityId },
    config: guardedConfig(assertOwner),
    hideError: true,
    signOutOnUnauthorized: false,
  });
export const saveThemePreferences = (body: ThemePreferenceUpdate, assertOwner?: () => void) =>
  handleReq<SavedThemePreferences>({
    url: "/api/private/account/content-preferences",
    method: "PUT",
    body,
    config: guardedConfig(assertOwner),
    hideError: true,
    signOutOnUnauthorized: false,
  });

export const replaceThemePreferences = (communityIds: string[], assertOwner: () => void) =>
  handleReq<SavedThemePreferences>({
    url: "/api/private/account/content-preferences/theme-selection",
    method: "PUT",
    body: { communityIds },
    config: guardedConfig(assertOwner),
    hideError: true,
    signOutOnUnauthorized: false,
  });
