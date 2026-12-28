"use client";

import { MutationObserver, useQueryClient } from "@tanstack/react-query";
import {
  readHiddenProfessionals,
  saveHiddenProfessional,
} from "@/api/req/account/hidden-professionals";
import { readHiddenThemes, saveHiddenTheme } from "@/api/req/account/hidden-themes";
import { getToken } from "@/hooks/cookies/token";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { store } from "@/store";
import { updateGuestContentExclusion } from "./guest-content-exclusions";
import { hiddenProfessionalMutation } from "./hidden-professionals-state";
import { hiddenThemeMutation } from "./hidden-themes-state";

export function useContentPreferenceActions() {
  const client = useQueryClient();
  const hasToken = useAuthTokenPresence();
  const userId = useAppSelector((state) => state.user?.id ?? null);
  const token = getToken();
  const ready = !(hasToken || token) || Boolean(userId);
  const assertOwner = () => {
    if (!ready || getToken() !== token || (token && store.getState().user?.id !== userId))
      throw new Error("Context changed");
  };
  const currentUserId = () => (getToken() === token ? (store.getState().user?.id ?? null) : null);
  const save = async (kind: "professional" | "theme", id: string, hidden: boolean) => {
    assertOwner();
    if (!token) {
      await updateGuestContentExclusion(kind, id, hidden, assertOwner);
    } else if (kind === "professional") {
      await new MutationObserver(
        client,
        hiddenProfessionalMutation(userId ?? "", client, {
          currentUserId,
          read: readHiddenProfessionals,
          save: saveHiddenProfessional,
        }),
      ).mutate({ professionalId: id, hidden });
    } else {
      await new MutationObserver(
        client,
        hiddenThemeMutation(userId ?? "", client, {
          currentUserId,
          read: readHiddenThemes,
          save: saveHiddenTheme,
        }),
      ).mutate({ communityId: id, hidden });
    }
    assertOwner();
  };
  return { ready, userId, save };
}
