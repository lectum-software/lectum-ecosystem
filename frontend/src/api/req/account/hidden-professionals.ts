import axios from "axios";
import { handleReq } from "@/api/handle";
import type { HiddenProfessionalUpdate } from "@/components/content-preferences/hidden-professionals-state";

const url = "/api/private/account/content-preferences/hidden-professionals";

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

export const readHiddenProfessionals = (signal: AbortSignal, assertOwner: () => void) =>
  handleReq({
    url,
    method: "GET",
    config: { ...guardedConfig(assertOwner), signal },
    hideError: true,
    signOutOnUnauthorized: false,
  });

export const saveHiddenProfessional = (body: HiddenProfessionalUpdate, assertOwner: () => void) =>
  handleReq({
    url,
    method: "PUT",
    body,
    config: guardedConfig(assertOwner),
    hideError: true,
    signOutOnUnauthorized: false,
  });
