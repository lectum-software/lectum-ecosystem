import { adminApi } from "@/api/client";
import { resolveApiData } from "@/api/handle";
import type { ApiResponse } from "@/api/types";

export type AdminReceivedReferral = {
  status: string;
  next_step: string;
  indicator_name: string | null;
  code: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  reward: string;
  cancel_operation_id: string | null;
  history: Array<{ id: string; at: string; label: string; reason?: string | null }>;
};
export type CancelReferralInput = { operation_id: string; confirmation: string; reason: string };
const path = (id: string) =>
  `/api/admin/private/psychologists/${encodeURIComponent(id)}/billing/referral`;
export async function getReceivedReferral(id: string) {
  const response = await adminApi.get<ApiResponse<AdminReceivedReferral>>(path(id));
  return resolveApiData(response.data);
}
export async function cancelReceivedReferral(id: string, input: CancelReferralInput) {
  const response = await adminApi.post<ApiResponse<{ cancelled: boolean }>>(
    `${path(id)}/cancel`,
    input,
  );
  return resolveApiData(response.data);
}
