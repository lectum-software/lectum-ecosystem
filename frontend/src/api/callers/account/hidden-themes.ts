"use client";

import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readHiddenThemes, saveHiddenTheme } from "@/api/req/account/hidden-themes";
import {
  hiddenThemeMutation,
  hiddenThemesKey,
  hiddenThemesQuery,
} from "@/components/content-preferences/hidden-themes-state";
import { store } from "@/store";

const gateway = {
  currentUserId: () => store.getState().user?.id ?? null,
  read: readHiddenThemes,
  save: saveHiddenTheme,
};

export function useHiddenThemes(userId: string, enabled: boolean) {
  return useQuery({
    ...hiddenThemesQuery(userId, gateway),
    enabled: Boolean(userId) && enabled,
  });
}

export function useSaveHiddenTheme(userId: string) {
  const client = useQueryClient();
  return useMutation(hiddenThemeMutation(userId, client, gateway));
}

export function useHiddenThemePending(userId: string) {
  return useIsMutating({ mutationKey: [...hiddenThemesKey(userId), "save"] }) > 0;
}
