import type { user } from "@/interfaces/objects";
import type { ReferralCheckoutSelection } from "@/modules/billing/referrals/checkout-selection";

export type IStripeBillingDTO = {
  auth: user;
  b: {
    request_key?: string;
    quote_revision?: string;
    intent?: "courtesy_renewal";
    flow_version?: "credit_only_v1" | "credit_referral_v1";
    confirm_payment?: boolean;
    referral?: ReferralCheckoutSelection | null;
  };
  p: { id?: string };
  q: { intent?: "courtesy_renewal" };
};
