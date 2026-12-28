import axios from "axios";
import { handleReq } from "@/api/handle";
import type { HiddenThemeUpdate } from "@/components/content-preferences/hidden-themes-state";

const url = "/api/private/account/content-preferences/hidden-themes";

function guardedConfig(assertOwner: () => void) {
  const transforms = axios.defaults.transformRequest;
  return {
    transformRequest: [
      ...(Array.isArray(transforms) ? transforms : transforms ? [transforms] : []),
      (data: unknown) => {
        // Runs after asynchronous auth/device interceptors, immediately before dispatch.
        assertOwner();
        return data;
      },
    ],
  };
}

export const readHiddenThemes = (signal: AbortSignal, assertOwner: () => void) =>
  handleReq({
    url,
    method: "GET",
    config: { ...guardedConfig(assertOwner), signal },
    hideError: true,
    signOutOnUnauthorized: false,
  });

export const saveHiddenTheme = (body: HiddenThemeUpdate, assertOwner: () => void) =>
  handleReq({
    url,
    method: "PUT",
    body,
    config: guardedConfig(assertOwner),
    hideError: true,
    signOutOnUnauthorized: false,
  });
