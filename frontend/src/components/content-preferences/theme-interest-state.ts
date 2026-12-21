import { mutationOptions, type QueryClient, queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const communityIdSchema = z.string().min(1).max(128);
export const themePreferencesSchema = z
  .object({
    action: z.enum(["select", "skip", "unselected"]),
    communityIds: z.array(communityIdSchema).max(500),
  })
  .refine((value) =>
    value.action === "select" ? value.communityIds.length > 0 : !value.communityIds.length,
  )
  .transform((value) => ({ ...value, communityIds: [...new Set(value.communityIds)] }));

type Gateway = {
  currentUserId: () => string | null;
  read: (signal: AbortSignal, assertOwner: () => void) => Promise<unknown>;
  add: (communityId: string, assertOwner: () => void) => Promise<unknown>;
};
export const themePreferencesKey = (userId: string) =>
  ["content_theme_preferences", userId] as const;

function ownerGuard(userId: string, gateway: Pick<Gateway, "currentUserId">) {
  return () => {
    if (!userId || gateway.currentUserId() !== userId)
      throw new Error("A conta mudou. Tente novamente.");
  };
}

export function themePreferencesQuery(userId: string, gateway: Gateway) {
  const assertOwner = ownerGuard(userId, gateway);
  return queryOptions({
    queryKey: themePreferencesKey(userId),
    enabled: Boolean(userId),
    staleTime: 30_000,
    retry: false,
    queryFn: async ({ signal }) => {
      assertOwner();
      const result = themePreferencesSchema.parse(await gateway.read(signal, assertOwner));
      assertOwner();
      return result;
    },
  });
}

export function themeInterestMutation(userId: string, client: QueryClient, gateway: Gateway) {
  const assertOwner = ownerGuard(userId, gateway);
  const queryKey = themePreferencesKey(userId);
  return mutationOptions({
    mutationKey: [...queryKey, "add"],
    scope: { id: JSON.stringify(queryKey) },
    retry: false,
    mutationFn: async (communityId: string) => {
      assertOwner();
      const id = communityIdSchema.parse(communityId);
      const result = themePreferencesSchema.parse(await gateway.add(id, assertOwner));
      assertOwner();
      if (result.action !== "select" || !result.communityIds.includes(id))
        throw new Error("Nao foi possivel confirmar a preferencia.");
      await client.cancelQueries({ queryKey, exact: true });
      assertOwner();
      client.setQueryData(queryKey, result);
      return result;
    },
    onSettled: async () => {
      if (gateway.currentUserId() !== userId) {
        client.removeQueries({ queryKey, exact: true });
        return;
      }
      await client.invalidateQueries({ queryKey, exact: true });
    },
  });
}

export function themeSelectionMutation(
  userId: string,
  client: QueryClient,
  gateway: Pick<Gateway, "currentUserId"> & {
    replace: (communityIds: string[], assertOwner: () => void) => Promise<unknown>;
  },
) {
  const assertOwner = ownerGuard(userId, gateway);
  const queryKey = themePreferencesKey(userId);
  return mutationOptions({
    mutationKey: [...queryKey, "replace"],
    scope: { id: JSON.stringify(queryKey) },
    retry: false,
    mutationFn: async (communityIds: string[]) => {
      assertOwner();
      const ids = [...new Set(z.array(communityIdSchema).max(500).parse(communityIds))];
      const result = themePreferencesSchema.parse(await gateway.replace(ids, assertOwner));
      assertOwner();
      if (
        result.action !== (ids.length ? "select" : "skip") ||
        result.communityIds.length !== ids.length ||
        ids.some((id) => !result.communityIds.includes(id))
      )
        throw new Error("Nao foi possivel confirmar a preferencia.");
      await client.cancelQueries({ queryKey, exact: true });
      assertOwner();
      client.setQueryData(queryKey, result);
      return result;
    },
    onSettled: async () => {
      if (gateway.currentUserId() !== userId) {
        client.removeQueries({ queryKey, exact: true });
        return;
      }
      await client.invalidateQueries({ queryKey, exact: true });
    },
  });
}
