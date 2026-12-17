import { callEndpoint } from "@/api/generator";
import { handleReq } from "@/api/handle";

export type ReferralFilter = "all" | "pending" | "earned" | "closed";
export type ReferralDashboard = {
  enabled: boolean;
  eligible: boolean;
  verification_unavailable: boolean;
  code: string | null;
  summary?: { pending: number; available: number; used: number };
  history: {
    page: number;
    has_more: boolean;
    items: {
      id: string;
      name: string;
      registered_at?: string;
      earned_at?: string | null;
      status: "pending" | "trial" | "earned" | "closed";
      benefit: "earned" | "applied" | null;
      period_start: string | null;
      period_end: string | null;
    }[];
  };
};
const route = "/api/private/psychologist/billing/referrals";
export const checkReferralCode = (code: string, signal: AbortSignal) =>
  handleReq<{ available: boolean }>({
    ...callEndpoint({ route: `${route}/code/check`, body: { code }, config: { signal } }),
    hideError: true,
  });
export const getReferralDashboard = (page: number, filter: ReferralFilter = "all") =>
  handleReq<ReferralDashboard>({
    ...callEndpoint({ route, query: { page, filter } }),
    hideError: true,
  });
export const issueReferralCode = () =>
  handleReq<{ code: string }>({
    ...callEndpoint({ route: `${route}/code`, method: "POST" }),
    hideError: true,
  });
export const getReferralHistory = (page: number, filter: ReferralFilter) =>
  handleReq<Pick<ReferralDashboard, "history">>({
    ...callEndpoint({ route, query: { page, filter, history_only: "true" } }),
    hideError: true,
  });
