"use client";

import { MutationObserver, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { useHiddenProfessionals } from "@/api/callers/account/hidden-professionals";
import { useHiddenThemes } from "@/api/callers/account/hidden-themes";
import {
  addThemeInterest,
  readThemePreferences,
  replaceThemePreferences,
} from "@/api/req/account/content-preferences";
import { getToken } from "@/hooks/cookies/token";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { store } from "@/store";
import {
  themePreferencesQuery,
  themePreferencesSchema,
  themeSelectionMutation,
} from "./theme-interest-state";
import {
  readLocalThemePreferences,
  replaceGuestThemePreferences,
  THEME_PREFERENCES_CHANGED,
} from "./theme-preference-storage";
import { useContentExclusions } from "./use-content-exclusions";

const subscribeHydration = () => () => {};

export function usePreferencesSettings() {
  const client = useQueryClient();
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );
  const hasToken = useAuthTokenPresence();
  const token = getToken();
  const storedUserId = useAppSelector((state) => state.user?.id ?? null);
  const userId = hasToken || token ? storedUserId : null;
  const ready = hydrated && (!(hasToken || token) || Boolean(userId));
  const currentUserId = () => (getToken() === token ? (store.getState().user?.id ?? null) : null);
  const assertOwner = () => {
    if (!ready || getToken() !== token || (token && currentUserId() !== userId))
      throw Error("Context changed");
  };
  const preferences = useQuery({
    ...themePreferencesQuery(userId ?? "", {
      currentUserId,
      read: readThemePreferences,
      add: addThemeInterest,
    }),
    enabled: ready && Boolean(userId),
  });
  const professionals = useHiddenProfessionals(userId ?? "", ready && Boolean(userId));
  const themes = useHiddenThemes(userId ?? "", ready && Boolean(userId));
  const exclusions = useContentExclusions(ready);
  const subscribeGuest = useCallback(
    (changed: () => void) => {
      if (!ready || userId) return () => {};
      window.addEventListener("storage", changed);
      window.addEventListener("focus", changed);
      window.addEventListener(THEME_PREFERENCES_CHANGED, changed);
      return () => {
        window.removeEventListener("storage", changed);
        window.removeEventListener("focus", changed);
        window.removeEventListener(THEME_PREFERENCES_CHANGED, changed);
      };
    },
    [ready, userId],
  );
  const guest = useSyncExternalStore(
    subscribeGuest,
    () => (ready && !userId ? JSON.stringify(readLocalThemePreferences(null)) : null),
    () => null,
  );
  const selected = userId
    ? preferences.data
    : guest
      ? themePreferencesSchema.safeParse(JSON.parse(guest)).data
      : null;
  const loading =
    !ready ||
    Boolean(userId && (preferences.isPending || professionals.isPending || themes.isPending));
  const failed = Boolean(
    userId && (preferences.isError || professionals.isError || themes.isError),
  );
  const save = async (ids: string[]) => {
    assertOwner();
    if (userId)
      await new MutationObserver(
        client,
        themeSelectionMutation(userId, client, {
          currentUserId,
          replace: replaceThemePreferences,
        }),
      ).mutate(ids);
    else await replaceGuestThemePreferences(ids, assertOwner);
    assertOwner();
    await client.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "community" && query.queryKey[1] === "feed",
    });
  };
  return {
    owner: userId ?? "guest",
    loading,
    failed,
    selectedIds: selected?.action === "select" ? selected.communityIds : [],
    exclusions,
    save,
    retry: () => {
      if (!userId || !ready) return;
      void preferences.refetch();
      void professionals.refetch();
      void themes.refetch();
    },
  };
}
