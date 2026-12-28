import { USER_COOKIE_AUTH_HEADERS } from "@/api/auth-cookie";
import { internalMeasurementConsentScope } from "@/components/privacy/internal-measurement";
import { getBearerToken, getToken } from "@/hooks/cookies/token";
import { getPublicApiSource } from "@/utils/public-asset-sources";
import { createDistributionContactTransport } from "./distribution-contact-transport";
import { getOrCreateAnalyticsIdentity } from "./storage";

const transport = createDistributionContactTransport({
  context: () => {
    if (typeof window === "undefined") return null;
    const scope = internalMeasurementConsentScope();
    if (!scope) return null;
    const identity = getOrCreateAnalyticsIdentity();
    return scope && identity
      ? {
          scope,
          visitor_id: identity.visitorId,
          session_id: identity.sessionId,
        }
      : null;
  },
  uuid: () => crypto.randomUUID(),
  send: async (body, signal) => {
    const source = getPublicApiSource();
    if (!source) return;
    const authenticated = Boolean(getToken());
    const token = authenticated ? getBearerToken() : null;
    await fetch(`${source.origin}/api/public/analytics/distribution-exposure/profile-entry`, {
      method: "POST",
      body: JSON.stringify(body),
      signal,
      keepalive: true,
      credentials: authenticated ? "include" : "omit",
      headers: {
        "Content-Type": "application/json",
        ...(authenticated ? USER_COOKIE_AUTH_HEADERS : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  },
});

export const recordDistributionProfileEntry = transport.profileEntry;
export const prepareDistributionContact = transport.contact;
