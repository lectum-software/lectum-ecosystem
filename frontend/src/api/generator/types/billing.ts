export type SubscriptionPlanSlug = "gratuito" | "profissional";

export type SubscriptionPlanFeatures = {
  specialties_limit?: number;
  services_limit?: number | "all";
  whatsapp_conversion?: boolean;
  verified_badge?: boolean;
  search_priority?: boolean;
  professional_community?: boolean;
  profile_video?: boolean;
  analytics?: boolean;
  patient_testimonials?: boolean;
  priority_support?: boolean;
};

/** Local catalog for new admissions, separate from existing contracted prices. */
export type PlanAdmissionOffer = {
  status: "available" | "paused" | "unavailable";
  source: "versioned_offer" | "legacy_plan" | "none";
  amount_cents: number | null;
  currency: "BRL";
  interval: "month";
  revision: string | null;
};

export type SubscriptionPlan = {
  id: string;
  slug: SubscriptionPlanSlug | string;
  name: string;
  price_cents: number;
  interval: string;
  features?: SubscriptionPlanFeatures | null;
  active: boolean;
  gateway_plan_id?: string | null;
  createdAt?: string;
  updatedAt?: string;
  /** Absent on older backends; never infer a paid offer from price_cents. */
  admission_offer?: PlanAdmissionOffer | null;
};

export type ProfessionalSubscriptionStatus = "inativa" | "ativa" | "inadimplente" | "cancelada";
export type ProfessionalSubscriptionSource =
  | "free_signup"
  | "mercadopago"
  | "stripe"
  | "admin_grant"
  | "legacy";

export type ProfessionalSubscription = {
  id: string;
  psychologist_id: string;
  plan_id: string;
  status: ProfessionalSubscriptionStatus | string;
  source?: ProfessionalSubscriptionSource | string | null;
  gateway?: string | null;
  gateway_subscription_id?: string | null;
  current_period_end?: string | null;
  billing_issue_started_at?: string | null;
  billing_grace_ends_at?: string | null;
  billing_downgraded_at?: string | null;
  billing_last_notice_key?: string | null;
  grant_reason?: string | null;
  grant_notes?: string | null;
  granted_by?: string | null;
  grant_started_at?: string | null;
  plan?: SubscriptionPlan | null;
  createdAt?: string;
  updatedAt?: string;
};

export type BillingPlansResponse = {
  plans: SubscriptionPlan[];
};

export type BillingCurrentResponse = {
  referral?: BillingReferralState | null;
  courtesy_notice?: CourtesyExpiryNotice | null;
  current: ProfessionalSubscription | null;
  billing_address_complete?: boolean;
  billing_address_editable?: boolean;
  referral_registration_pending?: boolean;
  referral_dashboard_available?: boolean;
  billing_address_maintenance_only?: boolean;
  capabilities?: {
    device_session_id?: boolean;
    device_session_id_dotted?: boolean;
  };
};

export type BillingReferralState = {
  block_reason?: "same_cpf" | null;
  state:
    | "card"
    | "address"
    | "whatsapp"
    | "registry"
    | "processing"
    | "review"
    | "active"
    | "active_no_renewal"
    | "ended_by_admin"
    | "ended"
    | "cancelled"
    | "converted"
    | "payment_review";
  subscription_id: string | null;
  indicator_name: string | null;
  code: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  amount_cents: number | null;
  renewal_cancelled_by_user: boolean;
  blocks_upgrade: boolean;
  cancel_operation_id: string | null;
  can_cancel_renewal: boolean;
};

export type CourtesyExpiryNotice = {
  title: string;
  body: string;
  expires_at: string;
  days_remaining: number;
  scheduled: boolean;
  action: string;
  href: string;
};

export type BillingPaymentMethod = {
  id: string;
  user_id: string;
  gateway: string;
  gateway_token?: string | null;
  brand?: string | null;
  last4?: string | null;
  exp_month?: number | null;
  exp_year?: number | null;
  createdAt?: string;
  updatedAt?: string;
};

export type BillingPaymentHistoryStatus =
  | "pago"
  | "pendente"
  | "recusado"
  | "cancelado"
  | "processado";

export type BillingPaymentHistoryItem = {
  id: string;
  title: string;
  description: string;
  amount_cents?: number | null;
  status: BillingPaymentHistoryStatus | string;
  status_label: string;
  occurred_at?: string | null;
  gateway: string;
  mode?: "test" | "live";
  external_id: string;
  invoice?: {
    id: string;
    status: string;
    number: string | null;
    mode: "test" | "live";
    downloadable: boolean;
  };
};

export type BillingSubscriptionResponse = {
  current: ProfessionalSubscription | null;
  subscription: ProfessionalSubscription | null;
  payment_method: BillingPaymentMethod | null;
  payment_history?: BillingPaymentHistoryItem[];
  /** Billable contract, separate from an active administrative courtesy. Absent on older backends. */
  maintenance_subscription?: ProfessionalSubscription | null;
  /** Read-only readiness for a confirmed payment without a fiscal snapshot; not an authorization. */
  fiscal_requirements?: BillingFiscalRequirements;
};

export type BillingFiscalRequirements = {
  address_complete: boolean;
  identity_complete: boolean;
  next_action:
    | "billing_address"
    | "registry_verification"
    | "complete_registration"
    | "support"
    | "none";
};

export type BillingSelectFreeResponse = {
  current: ProfessionalSubscription;
};

export type BillingCheckoutPayload = {
  card_token: string;
  device_session_id?: string;
  brand?: string | null;
  intent?: "courtesy_renewal";
  last4?: string | null;
  payment_type_id: "credit_card" | "debit_card" | "prepaid_card";
};

export type BillingCheckoutResponse = {
  current: ProfessionalSubscription;
  gateway_status?: string | null;
  pending_confirmation: boolean;
  init_point?: string | null;
  next_path?: string | null;
  scheduled_start_date?: string | null;
};

export type BillingSyncResponse = {
  current: ProfessionalSubscription | null;
  gateway_status?: string | null;
  synced: boolean;
};

export type BillingCancelSubscriptionResponse = {
  current: ProfessionalSubscription;
  subscription: ProfessionalSubscription;
  gateway_status?: string | null;
  canceled: boolean;
};

export type BillingPaymentMethodPayload = {
  card_token: string;
  device_session_id?: string;
  payment_type_id: "credit_card" | "debit_card" | "prepaid_card";
  brand?: string | null;
  last4?: string | null;
  exp_month?: number | null;
  exp_year?: number | null;
};

export type BillingPaymentMethodResponse = {
  current: ProfessionalSubscription;
  subscription: ProfessionalSubscription;
  payment_method: BillingPaymentMethod;
  gateway_status?: string | null;
  pending_confirmation: boolean;
};

export type BillingAddress = {
  id: string;
  user_id: string;
  zip: string;
  street: string;
  number: string;
  complement?: string | null;
  district: string;
  city: string;
  state: string;
  createdAt?: string;
  updatedAt?: string;
};

export type BillingAddressPayload = {
  zip: string;
  street: string;
  number: string;
  complement?: string | null;
  district: string;
  city: string;
  state: string;
};

export type BillingAddressResponse = {
  address: BillingAddress;
  next_path: string;
};
