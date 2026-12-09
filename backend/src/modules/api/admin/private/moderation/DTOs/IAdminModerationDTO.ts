import type { admin } from "@/interfaces/objects";
import type { RegistrationConfirmationReason } from "@/utils/registration-confirmation";

export type AdminModerationStatus = "all" | "pending" | "reviewing" | "resolved";
export type AdminModerationDecision = "all" | "allow_sensitive" | "block" | "safety_hold";
export type AdminModerationSeverity = "all" | "high" | "low" | "medium" | "urgent";
export type AdminModerationTargetType =
  | "all"
  | "community_post"
  | "post_reply"
  | "submitted_post"
  | "submitted_reply";

export type AdminModerationEventsQuery = {
  category?: string;
  community?: string;
  decision?: AdminModerationDecision;
  from?: string;
  limit?: number;
  page?: number;
  q?: string;
  severity?: AdminModerationSeverity;
  status?: AdminModerationStatus;
  targetType?: AdminModerationTargetType;
  to?: string;
};

export type AdminModerationOperationalAlertsGroup =
  | "all"
  | "compliance"
  | "denuncias"
  | "operacional";

export type AdminModerationPostReportReason =
  | "abuse"
  | "all"
  | "other"
  | "privacy"
  | "self_harm"
  | "spam";

export type AdminModerationPostReportContentType = "all" | "post" | "reply";

export type AdminModerationOperationalAlertsQuery = {
  alertType?: "all" | AdminModerationOperationalAlertType;
  contentType?: AdminModerationPostReportContentType;
  from?: string;
  group?: AdminModerationOperationalAlertsGroup;
  limit?: number;
  page?: number;
  plan?: "all" | "cortesia" | "gratuito" | "profissional";
  profileStatus?: "active" | "all" | "inactive";
  q?: string;
  reason?: AdminModerationPostReportReason;
  reporter?: "all" | "paciente" | "psicologo";
  status?: "all" | "dismissed" | "pending" | "upheld";
  to?: string;
  userRole?: "all" | "paciente" | "psicologo";
};

export type AdminCommunitySuggestionStatus = "all" | "agrupada" | "arquivada" | "pendente";

export type AdminCommunitySuggestionBlockStatus =
  | "arquivada"
  | "candidata"
  | "convertida"
  | "monitorando";

export type AdminCommunitySuggestionsQuery = {
  blockId?: "all" | "unassigned" | string;
  from?: string;
  limit?: number;
  page?: number;
  q?: string;
  status?: AdminCommunitySuggestionStatus;
  to?: string;
  userRole?: "all" | "paciente" | "psicologo";
};

export type AdminCommunitySuggestionBlockParams = {
  blockId: string;
};

export type AdminCommunitySuggestionParams = {
  suggestionId: string;
};

export type AdminCommunitySuggestionBlockBody = {
  description?: string | null;
  status?: AdminCommunitySuggestionBlockStatus;
  title?: string;
};

export type AdminCommunitySuggestionMoveBody = {
  blockId?: string | null;
};

export type AdminModerationEventParams = {
  id: string;
};

export type AdminModerationResolveBody = {
  note: string;
};

export type AdminModerationReportParams = {
  reportId: string;
};

export type AdminModerationReportResolveBody = {
  confirmation: string;
  measure?: "none" | "remove_content";
  reason: string;
  resolution: "dismissed" | "upheld";
};

export type IAdminModerationSummaryDTO = {
  auth?: admin;
  admin?: admin;
};

export type IAdminModerationEventsDTO = {
  q: AdminModerationEventsQuery;
  auth?: admin;
  admin?: admin;
};

export type IAdminModerationOperationalAlertsDTO = {
  q: AdminModerationOperationalAlertsQuery;
  auth?: admin;
  admin?: admin;
};

export type IAdminModerationEventDTO = {
  p: AdminModerationEventParams;
  auth?: admin;
  admin?: admin;
};

export type IAdminModerationResolveDTO = IAdminModerationEventDTO & {
  b: AdminModerationResolveBody;
};

export type IAdminModerationReportResolveDTO = {
  p: AdminModerationReportParams;
  b: AdminModerationReportResolveBody;
  auth?: admin;
  admin?: admin;
};

export type IAdminCommunitySuggestionsDTO = {
  q: AdminCommunitySuggestionsQuery;
  auth?: admin;
  admin?: admin;
};

export type IAdminCommunitySuggestionBlockCreateDTO = {
  b: AdminCommunitySuggestionBlockBody;
  auth?: admin;
  admin?: admin;
};

export type IAdminCommunitySuggestionBlockUpdateDTO = {
  p: AdminCommunitySuggestionBlockParams;
  b: AdminCommunitySuggestionBlockBody;
  auth?: admin;
  admin?: admin;
};

export type IAdminCommunitySuggestionMoveDTO = {
  p: AdminCommunitySuggestionParams;
  b: AdminCommunitySuggestionMoveBody;
  auth?: admin;
  admin?: admin;
};

export type IAdminCommunitySuggestionArchiveDTO = {
  p: AdminCommunitySuggestionParams;
  auth?: admin;
  admin?: admin;
};

export type AdminModerationCommunityDTO = {
  id: string;
  name: string;
  slug: string;
} | null;

export type AdminModerationAuthorDTO = {
  admin_label?: string;
  id: string;
  name: string;
  public_label: string;
  role: string;
  role_label: string;
  show_verified_badge: boolean;
};

export type AdminModerationEventItemDTO = {
  admin_content_url: string | null;
  author: AdminModerationAuthorDTO;
  blocked_before_publication: boolean;
  categories: string[];
  community: AdminModerationCommunityDTO;
  content_excerpt: string;
  created_at: Date;
  decision: string;
  id: string;
  matched_rules: string[];
  public_url: string | null;
  reason_code: string;
  reviewed_at: Date | null;
  resolved_at: Date | null;
  severity: string;
  status: string;
  target_id: string | null;
  target_type: string;
  title_snapshot: string | null;
};

export type AdminModerationEventDetailDTO = AdminModerationEventItemDTO & {
  admin_note: string | null;
  content_snapshot: string | null;
  reviewed_by_admin_id: string | null;
};

export type AdminModerationOperationalAlertType =
  | "invalid_whatsapp"
  | "patient_post_without_coverage"
  | "post_report"
  | "professional_crp_pending"
  | "psychologist_no_conversion"
  | "registration_error"
  | "unpublished_required_settings";

export type AdminModerationOperationalAlertPriority = "high" | "low" | "medium" | "urgent";

export type AdminModerationOperationalAlertGroup = "compliance" | "denuncias" | "operacional";

export type AdminModerationOperationalAlertEntityDTO = {
  href: string | null;
  id: string;
  label: string;
  type: "patient" | "post" | "psychologist" | "reply";
};

export type AdminModerationOperationalAlertFactDTO = {
  label: string;
  value: string;
};

export type AdminModerationOperationalAlertProfessionalDTO = {
  gender: string | null;
  id: string;
  is_subscriber: boolean;
  name: string;
  registry_verified: boolean;
  role_label: string;
  show_verified_badge: boolean;
};

export type AdminModerationOperationalAlertUserDTO = {
  id: string;
  name: string;
  role: string;
  role_label: string;
  show_verified_badge: boolean;
};

export type AdminModerationReportStatusGroup = "dismissed" | "pending" | "upheld";
export type AdminModerationReportItemDTO = {
  capabilities: {
    can_remove_content: boolean;
    can_resolve_dismissed: boolean;
    can_resolve_upheld: boolean;
  };
  content: {
    author: {
      avatar: string | null;
      id: string;
      name: string;
      role: string;
      role_label: string;
      verified: boolean;
    };
    available: boolean;
    body: string;
    community: {
      id: string;
      name: string;
      slug: string;
    };
    created_at: Date;
    excerpt: string;
    id: string;
    media: {
      media_type: string;
      media_url: string;
    } | null;
    public_url: string | null;
    title: string;
    type: "post" | "reply";
    unavailable_reason: string | null;
  };
  created_at: Date;
  description: string | null;
  id: string;
  moderation: {
    status: string;
    status_label: string;
  };
  reason: string;
  reason_label: string;
  reported_by: {
    label: string;
    name: string;
    role: string;
  };
  status: string;
  status_group: AdminModerationReportStatusGroup;
  status_label: string;
};

export type AdminModerationReportActionDTO = {
  affected_reports_count: number;
  content_already_unavailable: boolean;
  content_removed: boolean;
  report: AdminModerationReportItemDTO;
  source: "post_report+admin_activity_log";
};

export type AdminModerationReportChartType =
  | "all"
  | "patient_comments"
  | "patient_posts"
  | "psychologist_posts"
  | "psychologist_replies";

export type AdminModerationReportChartPointDTO = {
  date: string;
  dismissed: number;
  pending: number;
  upheld: number;
};

export type AdminModerationComplianceChartPointDTO = {
  date: string;
  invalid_whatsapp: number;
  professional_crp_pending: number;
};

export type AdminModerationOperationalChartPointDTO = {
  date: string;
  patient_posts_without_coverage_48h: number;
  psychologist_no_conversion_after_adaptation: number;
  registration_errors: number;
  unpublished_required_settings: number;
};

export type AdminModerationSensitiveContentChartPointDTO = {
  allow_sensitive: number;
  block: number;
  date: string;
  safety_hold: number;
};

export type AdminModerationOverviewChartsDTO = {
  compliance: {
    points: AdminModerationComplianceChartPointDTO[];
  };
  content_sensitive: {
    by_category: Record<
      string,
      {
        points: AdminModerationSensitiveContentChartPointDTO[];
      }
    >;
    categories: string[];
  };
  operational: {
    points: AdminModerationOperationalChartPointDTO[];
  };
  reports: Record<
    AdminModerationReportChartType,
    {
      points: AdminModerationReportChartPointDTO[];
    }
  >;
};

export type AdminModerationOperationalAlertDTO = {
  registration_confirmation?: {
    reason: RegistrationConfirmationReason;
    label: string;
    observed_at: Date | null;
  };
  action_href: string | null;
  action_label: string;
  age_hours: number | null;
  community: AdminModerationCommunityDTO;
  created_at: Date;
  description: string;
  entity: AdminModerationOperationalAlertEntityDTO;
  facts: AdminModerationOperationalAlertFactDTO[];
  group: AdminModerationOperationalAlertGroup;
  id: string;
  priority: AdminModerationOperationalAlertPriority;
  professional?: AdminModerationOperationalAlertProfessionalDTO | null;
  report?: AdminModerationReportItemDTO | null;
  source: string;
  title: string;
  type: AdminModerationOperationalAlertType;
  user?: AdminModerationOperationalAlertUserDTO | null;
};

export type AdminCommunitySuggestionUserDTO = {
  id: string;
  name: string;
  role: string;
  role_label: string;
  show_verified_badge: boolean;
};

export type AdminCommunitySuggestionBlockSummaryDTO = {
  id: string;
  created_at: Date;
  updated_at: Date;
  title: string;
  description: string | null;
  status: AdminCommunitySuggestionBlockStatus;
  suggestions_count: number;
  latest_suggestion_at: Date | null;
  community: AdminModerationCommunityDTO;
};

export type AdminCommunitySuggestionItemDTO = {
  id: string;
  block: AdminCommunitySuggestionBlockSummaryDTO | null;
  created_at: Date;
  status: AdminCommunitySuggestionStatus;
  theme: string;
  updated_at: Date;
  user: AdminCommunitySuggestionUserDTO;
};

export type AdminCommunitySuggestionsDTO = {
  blocks: AdminCommunitySuggestionBlockSummaryDTO[];
  count: number;
  page: number;
  pages: number;
  per_page: number;
  source: "community_suggestion+community_suggestion_block";
  suggestions: AdminCommunitySuggestionItemDTO[];
  summary: {
    archived_total: number;
    candidate_blocks: number;
    grouped_total: number;
    latest_suggestion_at: Date | null;
    monitoring_blocks: number;
    total_blocks: number;
    total_suggestions: number;
    ungrouped_total: number;
  };
};

export type AdminModerationOperationalAlertCountsDTO = {
  compliance_total: number;
  invalid_whatsapp: number;
  operational_total: number;
  patient_posts_without_coverage_48h: number;
  pending_reports: number;
  professional_crp_pending: number;
  psychologist_no_conversion_after_adaptation: number;
  registration_errors: number;
  total: number;
  unpublished_required_settings: number;
  urgent_total: number;
};

export type AdminModerationOperationalAlertsDTO = {
  counts: AdminModerationOperationalAlertCountsDTO;
  excluded_dimensions: {
    id: string;
    reason: string;
    title: string;
  }[];
  items: AdminModerationOperationalAlertDTO[];
  source: "post_report+community_post+post_reply+user+psychologist_profile+professional_subscription+profile_view_event+contact_request+post_vote+post_save+post_reply_save+post_share";
  thresholds: {
    patient_post_without_coverage_hours: number;
    psychologist_adaptation_days: number;
  };
};

export type AdminModerationSummaryDTO = {
  by_category: Record<string, number>;
  by_decision: Record<string, number>;
  by_severity: Record<string, number>;
  by_status: Record<string, number>;
  community_suggestions: {
    new_suggestions_total: number;
    total_suggestions: number;
  };
  latest_pending: AdminModerationEventItemDTO[];
  operational_alerts: AdminModerationOperationalAlertsDTO;
  overview_charts: AdminModerationOverviewChartsDTO;
  pending_total: number;
  source: "content_moderation_event";
  urgent_pending_total: number;
};

export type AdminModerationEventsDTO = {
  count: number;
  data: AdminModerationEventItemDTO[];
  page: number;
  pages: number;
  per_page: number;
  source: "content_moderation_event";
};

export type AdminModerationOperationalAlertsPageDTO = {
  count: number;
  counts: AdminModerationOperationalAlertCountsDTO;
  data: AdminModerationOperationalAlertDTO[];
  excluded_dimensions: AdminModerationOperationalAlertsDTO["excluded_dimensions"];
  group: AdminModerationOperationalAlertsGroup;
  page: number;
  pages: number;
  per_page: number;
  source: AdminModerationOperationalAlertsDTO["source"];
  thresholds: AdminModerationOperationalAlertsDTO["thresholds"];
};
