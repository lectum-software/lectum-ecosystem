import { mutationOptions, type QueryClient, queryOptions } from "@tanstack/react-query";
import { z } from "zod";

const professionalId = z.string().min(1).max(128);
export const hiddenProfessionalsSchema = z.object({ professionalIds: z.array(professionalId) });
export const hiddenProfessionalUpdateSchema = z
  .object({ professionalId, hidden: z.boolean() })
  .strict();
export type HiddenProfessionals = z.infer<typeof hiddenProfessionalsSchema>;
export type HiddenProfessionalUpdate = z.infer<typeof hiddenProfessionalUpdateSchema>;

type Gateway = {
  currentUserId: () => string | null;
  read: (signal: AbortSignal, assertOwner: () => void) => Promise<unknown>;
  save: (input: HiddenProfessionalUpdate, assertOwner: () => void) => Promise<unknown>;
};

export const hiddenProfessionalsKey = (userId: string) =>
  ["content_hidden_professionals", userId] as const;

function ownerGuard(userId: string, gateway: Gateway) {
  return () => {
    if (!userId || gateway.currentUserId() !== userId) {
      throw new Error("A conta mudou. Tente novamente.");
    }
  };
}

export function hiddenProfessionalsQuery(userId: string, gateway: Gateway) {
  const assertOwner = ownerGuard(userId, gateway);
  return queryOptions({
    queryKey: hiddenProfessionalsKey(userId),
    enabled: Boolean(userId),
    retry: false,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      assertOwner();
      const result = hiddenProfessionalsSchema.parse(await gateway.read(signal, assertOwner));
      assertOwner();
      return { professionalIds: [...new Set(result.professionalIds)] };
    },
  });
}

export function hiddenProfessionalMutation(userId: string, client: QueryClient, gateway: Gateway) {
  const assertOwner = ownerGuard(userId, gateway);
  const queryKey = hiddenProfessionalsKey(userId);
  return mutationOptions({
    mutationKey: [...queryKey, "save"],
    // Hide/restore from different surfaces must reach the server in the same order.
    scope: { id: JSON.stringify(queryKey) },
    retry: false,
    mutationFn: async (input: HiddenProfessionalUpdate) => {
      assertOwner();
      const body = hiddenProfessionalUpdateSchema.parse(input);
      const result = hiddenProfessionalUpdateSchema
        .strip()
        .parse(await gateway.save(body, assertOwner));
      assertOwner();
      if (result.professionalId !== body.professionalId || result.hidden !== body.hidden) {
        throw new Error("Nao foi possivel confirmar a preferencia.");
      }
      await client.cancelQueries({ queryKey, exact: true });
      assertOwner();
      client.setQueryData<HiddenProfessionals>(queryKey, (current) => {
        if (!current) return undefined;
        const ids = new Set(current.professionalIds);
        if (result.hidden) ids.add(result.professionalId);
        else ids.delete(result.professionalId);
        return { professionalIds: [...ids] };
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
