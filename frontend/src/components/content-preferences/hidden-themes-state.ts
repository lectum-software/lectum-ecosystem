import { mutationOptions, type QueryClient, queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const communityId = z.string().min(1).max(128);
export const hiddenThemesSchema = z.object({ communityIds: z.array(communityId) });
export const hiddenThemeUpdateSchema = z.object({ communityId, hidden: z.boolean() }).strict();
export type HiddenThemes = z.infer<typeof hiddenThemesSchema>;
export type HiddenThemeUpdate = z.infer<typeof hiddenThemeUpdateSchema>;

type Gateway = {
  currentUserId: () => string | null;
  read: (signal: AbortSignal, assertOwner: () => void) => Promise<unknown>;
  save: (input: HiddenThemeUpdate, assertOwner: () => void) => Promise<unknown>;
};

export const hiddenThemesKey = (userId: string) => ["content_hidden_themes", userId] as const;

function ownerGuard(userId: string, gateway: Pick<Gateway, "currentUserId">) {
  return () => {
    if (!userId || gateway.currentUserId() !== userId) {
      throw new Error("A conta mudou. Tente novamente.");
    }
  };
}

export function hiddenThemesQuery(
  userId: string,
  gateway: Pick<Gateway, "currentUserId" | "read">,
) {
  const assertOwner = ownerGuard(userId, gateway);
  return queryOptions({
    queryKey: hiddenThemesKey(userId),
    enabled: Boolean(userId),
    retry: false,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      assertOwner();
      const result = hiddenThemesSchema.parse(await gateway.read(signal, assertOwner));
      assertOwner();
      return { communityIds: [...new Set(result.communityIds)] };
    },
  });
}

export function hiddenThemeMutation(userId: string, client: QueryClient, gateway: Gateway) {
  const assertOwner = ownerGuard(userId, gateway);
  const queryKey = hiddenThemesKey(userId);
  return mutationOptions({
    mutationKey: [...queryKey, "save"],
    // Hide/restore from different surfaces must reach the server in the same order.
    scope: { id: JSON.stringify(queryKey) },
    retry: false,
    mutationFn: async (input: HiddenThemeUpdate) => {
      assertOwner();
      const body = hiddenThemeUpdateSchema.parse(input);
      const result = hiddenThemeUpdateSchema.strip().parse(await gateway.save(body, assertOwner));
      assertOwner();
      if (result.communityId !== body.communityId || result.hidden !== body.hidden) {
        throw new Error("Nao foi possivel confirmar a preferencia.");
      }
      await client.cancelQueries({ queryKey, exact: true });
      assertOwner();
      client.setQueryData<HiddenThemes>(queryKey, (current) => {
        if (!current) return undefined;
        const ids = new Set(current.communityIds);
        if (result.hidden) ids.add(result.communityId);
        else ids.delete(result.communityId);
        return { communityIds: [...ids] };
      });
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
