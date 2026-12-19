import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminPsychologistsKeys } from "@/api/cache/keys";
import {
  type CancelReferralInput,
  cancelReceivedReferral,
  getReceivedReferral,
} from "@/api/req/psychologists/referral";

export const useReceivedReferral = (id: string) =>
  useQuery({
    enabled: Boolean(id),
    queryKey: [...adminPsychologistsKeys.all, "received-referral", id],
    queryFn: () => getReceivedReferral(id),
  });
export function useCancelReceivedReferral(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CancelReferralInput) => cancelReceivedReferral(id, input),
    onSettled: () => client.invalidateQueries({ queryKey: adminPsychologistsKeys.all }),
  });
}
