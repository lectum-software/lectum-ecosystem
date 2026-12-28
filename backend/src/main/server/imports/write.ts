import { type RequestHandler, Router } from "express";
import adminAuth from "@/modules/api/admin/middlewares/_auth";
import apiAdminPrivateAuthHidrate from "@/modules/api/admin/private/auth/hidrate";
import apiAdminPrivateAuthLogout from "@/modules/api/admin/private/auth/logout";
import apiAdminPrivateCommunitiesContent from "@/modules/api/admin/private/communities/content";
import apiAdminPrivateCommunitiesDashboard from "@/modules/api/admin/private/communities/dashboard";
import apiAdminPrivateCommunitiesManage from "@/modules/api/admin/private/communities/manage";
import apiAdminPrivateDashboardExport from "@/modules/api/admin/private/dashboard/export";
import apiAdminPrivateDashboardSummary from "@/modules/api/admin/private/dashboard/summary";
import apiAdminEditorial from "@/modules/api/admin/private/editorial";
import apiAdminFeedback from "@/modules/api/admin/private/feedback";
import apiAdminPrivateFinanceDashboard from "@/modules/api/admin/private/finance/dashboard";
import apiAdminPrivateFinanceExpenses from "@/modules/api/admin/private/finance/expenses";
import apiAdminPrivateFinanceFees from "@/modules/api/admin/private/finance/fees";
import apiAdminPrivateFinanceHistory from "@/modules/api/admin/private/finance/history";
import apiAdminPrivateFinanceInvoices from "@/modules/api/admin/private/finance/invoices";
import apiAdminPrivateFinanceLists from "@/modules/api/admin/private/finance/lists";
import apiAdminPrivateModeration from "@/modules/api/admin/private/moderation";
import apiAdminPrivateNotifications from "@/modules/api/admin/private/notifications";
import apiAdminPrivatePatientsAccount from "@/modules/api/admin/private/patients/account";
import apiAdminPrivatePatientsActivities from "@/modules/api/admin/private/patients/activities";
import apiAdminPrivatePatientsDashboard from "@/modules/api/admin/private/patients/dashboard";
import apiAdminPrivatePatientsDetail from "@/modules/api/admin/private/patients/detail";
import apiAdminPrivatePatientsList from "@/modules/api/admin/private/patients/list";
import apiAdminPrivatePatientsProfileEdit from "@/modules/api/admin/private/patients/profile-edit";
import apiAdminPrivatePatientsReports from "@/modules/api/admin/private/patients/reports";
import apiAdminPrivatePsychologistsAccount from "@/modules/api/admin/private/psychologists/account";
import apiAdminPrivatePsychologistsActivities from "@/modules/api/admin/private/psychologists/activities";
import apiAdminPrivatePsychologistsBilling from "@/modules/api/admin/private/psychologists/billing";
import apiAdminPrivatePsychologistsDashboard from "@/modules/api/admin/private/psychologists/dashboard";
import apiAdminPrivatePsychologistsDetail from "@/modules/api/admin/private/psychologists/detail";
import apiAdminPrivatePsychologistsEngagement from "@/modules/api/admin/private/psychologists/engagement";
import apiAdminPrivatePsychologistsFeedback from "@/modules/api/admin/private/psychologists/feedback";
import apiAdminPrivatePsychologistsList from "@/modules/api/admin/private/psychologists/list";
import apiAdminPrivatePsychologistsProfileEdit from "@/modules/api/admin/private/psychologists/profile-edit";
import apiAdminPrivatePsychologistsRegistryVerification from "@/modules/api/admin/private/psychologists/registry-verification";
import apiAdminPrivateSettingsCatalogs from "@/modules/api/admin/private/settings/catalogs";
import apiAdminPrivateSettingsLegal from "@/modules/api/admin/private/settings/legal";
import apiAdminPrivateSettingsProxyDiagnostics from "@/modules/api/admin/private/settings/proxy-diagnostics";
import apiAdminPrivateSettingsSeo from "@/modules/api/admin/private/settings/seo";
import apiAdminPrivateSettingsSubscriptionPlan from "@/modules/api/admin/private/settings/subscription-plan";
import apiAdminPrivateTrafficExport from "@/modules/api/admin/private/traffic/export";
import apiAdminPrivateTrafficSummary from "@/modules/api/admin/private/traffic/summary";
import apiAdminPrivateVideoAssets from "@/modules/api/admin/private/video-assets";
import apiAdminPublicAuthLogin from "@/modules/api/admin/public/auth/login";
import privateAuth, { authenticateUserSession } from "@/modules/api/middlewares/_auth";
import optionalAuth from "@/modules/api/middlewares/optional-auth";
import { requireRole } from "@/modules/api/middlewares/require-role";
import apiPrivateAccount from "@/modules/api/private/account";
import museRead from "@/modules/api/private/ai-read/v1";
import apiPrivateAuthCode from "@/modules/api/private/auth/code";
import apiPrivateAuthConfirm from "@/modules/api/private/auth/confirm";
import apiPrivateAuthHidrate from "@/modules/api/private/auth/hidrate";
import apiPrivateAuthNeedReset from "@/modules/api/private/auth/need_reset";
import apiPrivateAuthReset from "@/modules/api/private/auth/reset";
import apiPrivateCommunity from "@/modules/api/private/community";
import apiPrivateDirectoryPsychologists from "@/modules/api/private/directory/psychologists";
import apiFeedback from "@/modules/api/private/feedback";
import apiPrivateLegal from "@/modules/api/private/legal";
import apiPrivateMarketingConsent from "@/modules/api/private/marketing/consent";
import apiPrivateNotificationClean from "@/modules/api/private/notification/clean";
import apiPrivateNotificationClick from "@/modules/api/private/notification/click";
import apiPrivateNotificationIndex from "@/modules/api/private/notification/index";
import apiPrivateNotificationSeen from "@/modules/api/private/notification/seen";
import apiPrivateNotificationUpdate from "@/modules/api/private/notification/update";
import apiPrivateVerificationVideo from "@/modules/api/private/notification/verification-video";
import apiPrivateNotificationPreferenceShow from "@/modules/api/private/notification_preference/show";
import apiPrivateNotificationPreferenceUpdate from "@/modules/api/private/notification_preference/update";
import apiPrivateNotificationSubscriptionKey from "@/modules/api/private/notification_subscription/key";
import apiPrivateNotificationSubscriptionStore from "@/modules/api/private/notification_subscription/store";
import apiPrivatePatientFavorites from "@/modules/api/private/patient/favorites";
import apiPrivatePatientFollows from "@/modules/api/private/patient/follows";
import apiPrivatePatientOnboarding from "@/modules/api/private/patient/onboarding";
import apiPrivatePatientProfile from "@/modules/api/private/patient/profile";
import apiPrivatePatientReviews from "@/modules/api/private/patient/reviews";
import apiPrivatePosts from "@/modules/api/private/posts";
import apiPrivatePsychologistAnalytics from "@/modules/api/private/psychologist/analytics";
import apiPrivatePsychologistBillingAddress from "@/modules/api/private/psychologist/billing/address";
import apiPrivatePsychologistBillingCheckout from "@/modules/api/private/psychologist/billing/checkout";
import apiPrivatePsychologistBillingCurrent from "@/modules/api/private/psychologist/billing/current";
import apiPrivatePsychologistBillingPaymentMethodSession from "@/modules/api/private/psychologist/billing/payment-method/session";
import apiPrivatePsychologistBillingPlans from "@/modules/api/private/psychologist/billing/plans";
import apiPrivatePsychologistBillingReferrals from "@/modules/api/private/psychologist/billing/referrals";
import apiPrivatePsychologistBillingSelectFree from "@/modules/api/private/psychologist/billing/select-free";
import apiPrivatePsychologistBillingStripe from "@/modules/api/private/psychologist/billing/stripe";
import apiPrivatePsychologistBillingSubscription from "@/modules/api/private/psychologist/billing/subscription";
import apiPrivatePsychologistBillingSync from "@/modules/api/private/psychologist/billing/sync";
import apiPrivatePsychologistCfp from "@/modules/api/private/psychologist/cfp";
import apiPrivatePsychologistFreeProfile from "@/modules/api/private/psychologist/free-profile";
import apiPrivatePsychologistReviews from "@/modules/api/private/psychologist/reviews";
import apiPrivateWhatsappReports from "@/modules/api/private/psychologist/whatsapp-reports";
import apiPrivatePsychologistWhatsappVerification from "@/modules/api/private/psychologist/whatsapp-verification";
import apiPrivateVideoAssets from "@/modules/api/private/video-assets";
import apiPublicAnalyticsAction from "@/modules/api/public/analytics/action";
import apiPublicAnalyticsContentAttention from "@/modules/api/public/analytics/content-attention";
import apiPublicAnalyticsContentVideoWatch from "@/modules/api/public/analytics/content-video-watch";
import apiPublicDistributionExposure from "@/modules/api/public/analytics/distribution-exposure";
import apiPublicAnalyticsLocationCapture from "@/modules/api/public/analytics/location-capture";
import apiPublicAnalyticsPageView from "@/modules/api/public/analytics/page-view";
import apiPublicAuthLogin from "@/modules/api/public/auth/login";
import apiPublicAuthRecovery from "@/modules/api/public/auth/recovery";
import apiPublicAuthReset from "@/modules/api/public/auth/reset";
import apiPublicStripeBillingWebhook from "@/modules/api/public/billing/stripe/webhook";
import apiPublicBillingWebhook from "@/modules/api/public/billing/webhook";
import apiPublicGoogleCallback from "@/modules/api/public/google/callback";
import apiPublicGoogleLink from "@/modules/api/public/google/link";
import apiPublicGoogleLogin from "@/modules/api/public/google/login";
import apiPublicGoogleMe from "@/modules/api/public/google/me";
import apiPublicLegal from "@/modules/api/public/legal";
import apiPublicMarketingAttribution from "@/modules/api/public/marketing/attribution";
import apiPublicSeoCommunity from "@/modules/api/public/seo/community";
import apiPublicSeoCommunityPost from "@/modules/api/public/seo/community-post";
import apiPublicSeoMetadata from "@/modules/api/public/seo/metadata";
import apiPublicSeoPsychologist from "@/modules/api/public/seo/psychologist";
import apiPublicSeoSitemap from "@/modules/api/public/seo/sitemap";
import apiPublicUser from "@/modules/api/public/user";
import apiPublicVideoAssets from "@/modules/api/public/video-assets";
import apiPublicVideoStreamWebhook from "@/modules/api/public/video-stream/webhook";
import {
  listPrivateRoutePolicyViolations,
  type MountedRoutePolicyRecord,
  type PrivateRoleGuard,
} from "./route-policy";

const endpoint = Router();
type ExpressRouter = ReturnType<typeof Router>;
type MountHandler = ExpressRouter | RequestHandler;

const mountedRoutes: MountedRoutePolicyRecord[] = [];
const endpointUse = endpoint.use.bind(endpoint) as (
  path: string,
  ...handlers: MountHandler[]
) => void;

const mountRoute = (path: string, ...handlers: MountHandler[]) => {
  const adminProtected = path.startsWith("/api/admin/private/");
  mountedRoutes.push({ adminProtected, path });
  endpointUse(path, ...(adminProtected ? [adminAuth, ...handlers] : handlers));
};

const mountAuthOnlyRoute = (path: string, router: ExpressRouter) => {
  mountedRoutes.push({ authOnly: true, path });
  endpointUse(path, privateAuth, router);
};

const mountLegacyPublicVideoPlaybackRoute = (router: ExpressRouter) => {
  const path = "/api/private/video-assets";
  mountedRoutes.push({ legacyPublicPlayback: true, path });
  endpointUse(path, optionalAuth, router);
};

const mountRoleGuardedRoute = (path: string, role: PrivateRoleGuard, router: ExpressRouter) => {
  mountedRoutes.push({ path, role });
  endpointUse(path, privateAuth, requireRole(role), router);
};

const assertPrivateRoleGuards = () => {
  const { roleGuardViolations, unprotectedAdminRoutes, userAuthOnlyViolations } =
    listPrivateRoutePolicyViolations(mountedRoutes);

  if (roleGuardViolations.length > 0) {
    throw new Error(
      `[security] Rotas privadas sem requireRole correto: ${roleGuardViolations
        .map((route) => `${route.path}=>${route.role || "sem-role"}`)
        .join(", ")}`,
    );
  }

  if (userAuthOnlyViolations.length > 0) {
    throw new Error(
      `[security] Rotas privadas user-level sem _auth-only: ${userAuthOnlyViolations
        .map((route) => `${route.path}=>${route.role || "sem-auth-only"}`)
        .join(", ")}`,
    );
  }

  if (unprotectedAdminRoutes.length > 0) {
    throw new Error(
      `[security] Rotas administrativas privadas sem autenticação central: ${unprotectedAdminRoutes
        .map((route) => route.path)
        .join(", ")}`,
    );
  }
};

mountRoute("/api/private/auth/code", apiPrivateAuthCode);
mountRoute("/api/private/auth/confirm", apiPrivateAuthConfirm);
mountRoute("/api/private/auth/hidrate", apiPrivateAuthHidrate);
mountRoute("/api/private/auth/need_reset", apiPrivateAuthNeedReset);
mountRoute("/api/private/auth/reset", apiPrivateAuthReset);
// Segurança/logout da própria conta precisam continuar acessíveis antes da confirmação.
mountRoute("/api/private/account", authenticateUserSession, apiPrivateAccount);
mountRoute("/api/private/community", optionalAuth, apiPrivateCommunity);
mountRoute("/api/private/posts", optionalAuth, apiPrivatePosts);
mountRoute("/api/public/analytics/action", apiPublicAnalyticsAction);
mountRoute("/api/public/analytics/content-attention", apiPublicAnalyticsContentAttention);
mountRoute("/api/public/analytics/content-video-watch", apiPublicAnalyticsContentVideoWatch);
mountRoute("/api/public/analytics/distribution-exposure", apiPublicDistributionExposure);
mountRoute("/api/public/analytics/location-capture", apiPublicAnalyticsLocationCapture);
mountRoute("/api/public/analytics/page-view", apiPublicAnalyticsPageView);
mountRoute("/api/public/auth/login", apiPublicAuthLogin);
mountRoute("/api/public/auth/recovery", apiPublicAuthRecovery);
mountRoute("/api/public/auth/reset", apiPublicAuthReset);
mountRoute("/api/public/billing/webhook", apiPublicBillingWebhook);
mountRoute("/api/public/billing/stripe/webhook", apiPublicStripeBillingWebhook);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/stripe",
  "psicologo",
  apiPrivatePsychologistBillingStripe,
);
mountRoute("/api/public/google/callback", apiPublicGoogleCallback);
mountRoute("/api/public/google/link", apiPublicGoogleLink);
mountRoute("/api/public/google/login", apiPublicGoogleLogin);
mountRoute("/api/public/google/me", apiPublicGoogleMe);
mountRoute("/api/public/seo/community", apiPublicSeoCommunity);
mountRoute("/api/public/seo/community-post", apiPublicSeoCommunityPost);
mountRoute("/api/public/seo/metadata", apiPublicSeoMetadata);
mountRoute("/api/public/seo/psychologist", apiPublicSeoPsychologist);
mountRoute("/api/public/seo/sitemap", apiPublicSeoSitemap);
mountRoute("/api/public/user", apiPublicUser);
mountRoute("/api/public/legal", apiPublicLegal);
mountAuthOnlyRoute("/api/private/legal", apiPrivateLegal);
mountAuthOnlyRoute("/api/private/marketing/consent", apiPrivateMarketingConsent);
mountRoute("/api/public/marketing/attribution", apiPublicMarketingAttribution);
mountRoute("/api/public/video-assets", optionalAuth, apiPublicVideoAssets);
mountRoute("/api/public/video-stream/webhook", apiPublicVideoStreamWebhook);
mountRoute("/api/admin/public/auth/login", apiAdminPublicAuthLogin);
mountRoute("/api/admin/private/editorial", apiAdminEditorial);
mountRoute("/api/admin/private/auth/hidrate", apiAdminPrivateAuthHidrate);
mountRoute("/api/admin/private/auth/logout", apiAdminPrivateAuthLogout);
mountRoute("/api/admin/private/communities/dashboard", apiAdminPrivateCommunitiesDashboard);
mountRoute("/api/admin/private/communities/content", apiAdminPrivateCommunitiesContent);
mountRoute("/api/admin/private/communities", apiAdminPrivateCommunitiesManage);
mountRoute("/api/admin/private/dashboard/summary", apiAdminPrivateDashboardSummary);
mountRoute("/api/admin/private/dashboard/export", apiAdminPrivateDashboardExport);
mountRoute("/api/admin/private/finance/dashboard", apiAdminPrivateFinanceDashboard);
mountRoute("/api/admin/private/finance/history", apiAdminPrivateFinanceHistory);
mountRoute("/api/admin/private/finance/expenses", apiAdminPrivateFinanceExpenses);
mountRoute("/api/admin/private/finance/fees", apiAdminPrivateFinanceFees);
mountRoute("/api/admin/private/finance/invoices", apiAdminPrivateFinanceInvoices);
mountRoute("/api/admin/private/finance", apiAdminPrivateFinanceLists);
mountRoute("/api/admin/private/moderation", apiAdminPrivateModeration);
mountRoute("/api/admin/private/feedback", apiAdminFeedback);
mountAuthOnlyRoute("/api/private/feedback", apiFeedback);
mountRoute("/api/admin/private/notifications", apiAdminPrivateNotifications);
mountRoute("/api/admin/private/patients/dashboard", apiAdminPrivatePatientsDashboard);
mountRoute("/api/admin/private/patients", apiAdminPrivatePatientsList);
mountRoute("/api/admin/private/patients", apiAdminPrivatePatientsDetail);
mountRoute("/api/admin/private/patients", apiAdminPrivatePatientsProfileEdit);
mountRoute("/api/admin/private/patients", apiAdminPrivatePatientsAccount);
mountRoute("/api/admin/private/patients", apiAdminPrivatePatientsActivities);
mountRoute("/api/admin/private/patients", apiAdminPrivatePatientsReports);
mountRoute("/api/admin/private/psychologists/dashboard", apiAdminPrivatePsychologistsDashboard);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsList);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsDetail);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsBilling);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsRegistryVerification);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsProfileEdit);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsAccount);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsEngagement);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsFeedback);
mountRoute("/api/admin/private/psychologists", apiAdminPrivatePsychologistsActivities);
mountRoute("/api/admin/private/settings/catalogs", apiAdminPrivateSettingsCatalogs);
mountRoute("/api/admin/private/settings/legal", apiAdminPrivateSettingsLegal);
mountRoute(
  "/api/admin/private/settings/proxy-diagnostics",
  apiAdminPrivateSettingsProxyDiagnostics,
);
mountRoute("/api/admin/private/settings/seo", apiAdminPrivateSettingsSeo);
mountRoute(
  "/api/admin/private/settings/subscription-plan",
  apiAdminPrivateSettingsSubscriptionPlan,
);
mountRoute("/api/admin/private/traffic/summary", apiAdminPrivateTrafficSummary);
mountRoute("/api/admin/private/traffic/export", apiAdminPrivateTrafficExport);
mountRoute("/api/admin/private/video-assets", apiAdminPrivateVideoAssets);
mountAuthOnlyRoute("/api/private/user/favorites", apiPrivatePatientFavorites);
mountAuthOnlyRoute("/api/private/user/reviews", apiPrivatePatientReviews);
// Compatibilidade de rollout: versões anteriores do frontend tratam esta
// referência opaca como endpoint. O router compatível contém somente GET playback;
// uploads, status e exclusão continuam caindo no mount autenticado logo abaixo.
mountLegacyPublicVideoPlaybackRoute(apiPublicVideoAssets);
mountAuthOnlyRoute("/api/private/video-assets", apiPrivateVideoAssets);
mountRoleGuardedRoute("/api/private/patient/favorites", "paciente", apiPrivatePatientFavorites);
mountRoleGuardedRoute("/api/private/patient/follows", "paciente", apiPrivatePatientFollows);
mountRoleGuardedRoute("/api/private/patient/profile", "paciente", apiPrivatePatientProfile);
mountRoleGuardedRoute("/api/private/patient/onboarding", "paciente", apiPrivatePatientOnboarding);
mountRoleGuardedRoute("/api/private/patient/reviews", "paciente", apiPrivatePatientReviews);
mountRoleGuardedRoute(
  "/api/private/psychologist/analytics",
  "psicologo",
  apiPrivatePsychologistAnalytics,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/whatsapp-reports",
  "psicologo",
  apiPrivateWhatsappReports,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/plans",
  "psicologo",
  apiPrivatePsychologistBillingPlans,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/current",
  "psicologo",
  apiPrivatePsychologistBillingCurrent,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/referrals",
  "psicologo",
  apiPrivatePsychologistBillingReferrals,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/subscription",
  "psicologo",
  apiPrivatePsychologistBillingSubscription,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/sync",
  "psicologo",
  apiPrivatePsychologistBillingSync,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/checkout",
  "psicologo",
  apiPrivatePsychologistBillingCheckout,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/payment-method/session",
  "psicologo",
  apiPrivatePsychologistBillingPaymentMethodSession,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/address",
  "psicologo",
  apiPrivatePsychologistBillingAddress,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/billing/select-free",
  "psicologo",
  apiPrivatePsychologistBillingSelectFree,
);
mountRoleGuardedRoute("/api/private/psychologist/cfp", "psicologo", apiPrivatePsychologistCfp);
mountRoleGuardedRoute(
  "/api/private/psychologist/free-profile",
  "psicologo",
  apiPrivatePsychologistFreeProfile,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/reviews",
  "psicologo",
  apiPrivatePsychologistReviews,
);
mountRoleGuardedRoute(
  "/api/private/psychologist/whatsapp/verification",
  "psicologo",
  apiPrivatePsychologistWhatsappVerification,
);
mountRoute("/api/private/directory/psychologists", apiPrivateDirectoryPsychologists);
mountRoute("/api/private/notification/clean", apiPrivateNotificationClean);
mountRoute("/api/private/notification/seen", apiPrivateNotificationSeen);
mountRoute("/api/private/notification/verification-video", apiPrivateVerificationVideo);
mountRoute("/api/private/notification", apiPrivateNotificationClick);
mountRoute("/api/private/notification/index", apiPrivateNotificationIndex);
mountRoute("/api/private/notification/update", apiPrivateNotificationUpdate);
mountRoute("/api/private/notification_preference/show", apiPrivateNotificationPreferenceShow);
mountRoute("/api/private/notification_preference/update", apiPrivateNotificationPreferenceUpdate);
mountRoute("/api/private/notification_subscription/key", apiPrivateNotificationSubscriptionKey);
mountRoute("/api/private/notification_subscription/store", apiPrivateNotificationSubscriptionStore);

mountRoute("/api/private/ai-read/v1", museRead);

assertPrivateRoleGuards();

export default endpoint;
