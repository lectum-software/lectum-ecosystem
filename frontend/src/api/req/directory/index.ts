import { callEndpoint } from "@/api/generator";
import type {
  DirectoryPsychologistContactClickResponse,
  DirectoryPsychologistContactPayload,
  DirectoryPsychologistContactResponse,
  DirectoryPsychologistProfile,
  DirectoryPsychologistProfileListQuery,
  DirectoryPsychologistProfilePostsResponse,
  DirectoryPsychologistProfileReviewsResponse,
  DirectoryPsychologistProfileViewResponse,
  DirectoryPsychologistSearchImpressionPayload,
  DirectoryPsychologistsQuery,
  DirectoryPsychologistsResponse,
  DirectoryPsychologistVideoWatchPayload,
  DirectoryPsychologistVideoWatchResponse,
} from "@/api/generator/types/directory";
import { handleReq } from "@/api/handle";
import { prepareDistributionContact } from "@/components/analytics/distribution-contact-binding";
import type { DistributionContactSource } from "@/components/analytics/distribution-contact-transport";
import { googleActionScope, trackGoogleEvent } from "@/components/analytics/google-runtime";
import { prepareMuseContact } from "@/components/analytics/muse-contact-ticket";
import {
  hasInternalMeasurementConsent,
  internalMeasurementConsentScope,
} from "@/components/privacy/internal-measurement";
import { getProfileViewNavigationOrigin } from "@/utils/navigation-history";

export const getDirectoryPsychologists = async (query: DirectoryPsychologistsQuery = {}) => {
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists",
    query,
  });

  return handleReq<DirectoryPsychologistsResponse>(handle);
};

export const getDirectoryPsychologist = async (id: string) => {
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id",
    params: { id },
  });

  return handleReq<DirectoryPsychologistProfile>(handle);
};

export const getDirectoryPsychologistPosts = async (
  id: string,
  query: DirectoryPsychologistProfileListQuery = {},
) => {
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id/posts",
    params: { id },
    query,
  });

  return handleReq<DirectoryPsychologistProfilePostsResponse>(handle);
};

export const getDirectoryPsychologistReviews = async (
  id: string,
  query: DirectoryPsychologistProfileListQuery = {},
) => {
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id/reviews",
    params: { id },
    query,
  });

  return handleReq<DirectoryPsychologistProfileReviewsResponse>(handle);
};

export const createDirectoryPsychologistContact = async (
  id: string,
  body: DirectoryPsychologistContactPayload,
) => {
  const scope = internalMeasurementConsentScope();
  const origin = await prepareDistributionContact(id, body.contact_confirmed === true, {
    fromProfile: true,
  });
  const allowed = scope !== null && hasInternalMeasurementConsent(scope);
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id/contact",
    method: "POST",
    params: { id },
    body: {
      ...body,
      ...(allowed ? origin : {}),
      measurement_allowed: allowed,
      ...(allowed ? { visitor_id: getOrCreateAnalyticsIdentity()?.visitorId } : {}),
    },
  });

  return handleReq<DirectoryPsychologistContactResponse>({
    ...handle,
    signOutOnUnauthorized: false,
    showSuccess: true,
  });
};

export const createDirectoryPsychologistContactClick = async (
  id: string,
  contactConfirmed = false,
  source: DistributionContactSource = {},
) => {
  const googleScope = googleActionScope();
  const scope = internalMeasurementConsentScope();
  const muse = await prepareMuseContact(id, scope);
  const origin = muse?.smoke ? {} : await prepareDistributionContact(id, contactConfirmed, source);
  const allowed = scope !== null && hasInternalMeasurementConsent(scope);
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id/contact-click",
    method: "POST",
    body: {
      measurement_allowed: allowed,
      ...(allowed && muse
        ? { muse_snapshot: muse.raw, ...(muse.guest ? { muse_guest_token: muse.guest } : {}) }
        : {}),
      contact_confirmed: contactConfirmed,
      ...(allowed ? origin : {}),
      ...(allowed ? { visitor_id: getOrCreateAnalyticsIdentity()?.visitorId } : {}),
    },
    params: { id },
  });

  const result = await handleReq<DirectoryPsychologistContactClickResponse>({
    ...handle,
    hideError: true,
    signOutOnUnauthorized: false,
  });
  if (
    result?.whatsapp_url &&
    !result.muse_smoke &&
    !muse?.smoke &&
    hasInternalMeasurementConsent(scope)
  )
    void trackGoogleEvent("whatsapp_click", googleScope);
  return result && muse?.smoke ? { ...result, muse_smoke: true } : result;
};

export const trackDirectoryPsychologistProfileView = async (id: string) => {
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id/view",
    body: { origin_path: getProfileViewNavigationOrigin() ?? undefined },
    method: "POST",
    params: { id },
  });

  return handleReq<DirectoryPsychologistProfileViewResponse>({
    ...handle,
    hideError: true,
    signOutOnUnauthorized: false,
  });
};

export const trackDirectoryPsychologistSearchImpression = async (
  id: string,
  body: DirectoryPsychologistSearchImpressionPayload = {},
) => {
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id/search-impression",
    method: "POST",
    params: { id },
    body,
  });

  return handleReq<DirectoryPsychologistProfileViewResponse>({
    ...handle,
    hideError: true,
    signOutOnUnauthorized: false,
  });
};

export const trackDirectoryPsychologistVideoWatch = async (
  id: string,
  body: DirectoryPsychologistVideoWatchPayload,
) => {
  const handle = callEndpoint({
    route: "/api/private/directory/psychologists/:id/video-watch",
    method: "POST",
    params: { id },
    body: {
      ...body,
      origin_path:
        body.origin_path ??
        (typeof window !== "undefined"
          ? window.location.pathname + window.location.search
          : undefined),
    },
  });

  return handleReq<DirectoryPsychologistVideoWatchResponse>({
    ...handle,
    hideError: true,
    signOutOnUnauthorized: false,
  });
};

import { getOrCreateAnalyticsIdentity } from "@/components/analytics/storage";
