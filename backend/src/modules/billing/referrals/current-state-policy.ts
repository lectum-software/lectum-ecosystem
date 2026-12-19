type Registration = { state: string; trial_started_at: Date | null; trial_ends_at: Date | null };
type Operation = {
  state: string;
  last_error_code: string | null;
  provider_payment_method_id: string | null;
};
type Subscription = {
  status: string;
  gateway_subscription_id: string | null;
  current_period_end: Date | null;
};

export function resolveReferralState(
  input: {
    registration: Registration | null;
    operation: Operation | null;
    subscription: Subscription | null;
    endedByAdmin: boolean;
    addressReady: boolean;
    whatsappReady: boolean;
    approved: boolean;
  },
  now = new Date(),
) {
  const { registration: r, operation: op, subscription: sub } = input;
  if (input.endedByAdmin) return "ended_by_admin";
  const confirmed = Boolean(
    r?.trial_started_at &&
      r.trial_ends_at &&
      r.state !== "activating" &&
      sub?.gateway_subscription_id,
  );
  if (r?.state === "qualified") return "converted";
  if (r && ["expired", "rejected"].includes(r.state)) return "ended";
  if (
    confirmed &&
    r?.trial_ends_at &&
    r.trial_started_at! <= now &&
    r.trial_ends_at > now &&
    ["trial", "cancelled"].includes(r.state)
  ) {
    if (
      sub?.current_period_end &&
      sub.current_period_end > now &&
      ["ativa", "cancelada"].includes(sub.status)
    )
      return sub.status === "cancelada" ? "active_no_renewal" : "active";
    return "review";
  }
  if (confirmed && r?.trial_ends_at && r.trial_ends_at <= now) {
    if (sub?.current_period_end && sub.current_period_end > now && sub.status === "ativa")
      return "converted";
    return sub?.status === "cancelada" ? "ended" : "payment_review";
  }
  if (
    r?.state === "cancelled" ||
    op?.last_error_code === "referral_checkout_cancelled" ||
    op?.state === "failed"
  )
    return "cancelled";
  // A safe cancellation is not evidence that activation succeeded or is still running.
  if (op?.state === "review_required") return "review";
  if (r?.state === "activating") return "processing";
  if (!op?.provider_payment_method_id) return "card";
  if (!input.addressReady) return "address";
  if (!input.whatsappReady) return "whatsapp";
  if (!input.approved) return "registry";
  return "processing";
}
