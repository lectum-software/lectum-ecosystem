"use client";

import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  readHiddenProfessionals,
  saveHiddenProfessional,
} from "@/api/req/account/hidden-professionals";
import {
  hiddenProfessionalMutation,
  hiddenProfessionalsKey,
  hiddenProfessionalsQuery,
} from "@/components/content-preferences/hidden-professionals-state";
import { store } from "@/store";

const gateway = {
  currentUserId: () => store.getState().user?.id ?? null,
  read: readHiddenProfessionals,
  save: saveHiddenProfessional,
};

export function useHiddenProfessionals(userId: string, enabled: boolean) {
  return useQuery({
    ...hiddenProfessionalsQuery(userId, gateway),
    enabled: Boolean(userId) && enabled,
  });
}

export function useSaveHiddenProfessional(userId: string) {
  const client = useQueryClient();
  return useMutation(hiddenProfessionalMutation(userId, client, gateway));
}

export function useHiddenProfessionalPending(userId: string) {
  return useIsMutating({ mutationKey: [...hiddenProfessionalsKey(userId), "save"] }) > 0;
}
