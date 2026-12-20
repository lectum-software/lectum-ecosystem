import { USER_COOKIE_AUTH_HEADERS } from "@/api/auth-cookie";
import { internalMeasurementConsentScope } from "@/components/privacy/internal-measurement";
import { getBearerToken, getToken } from "@/hooks/cookies/token";
import { getPublicApiSource } from "@/utils/public-asset-sources";
import { createDistributionVideoActionTransport } from "./distribution-video-action-transport";
import { getOrCreateAnalyticsIdentity } from "./storage";

const transport = createDistributionVideoActionTransport({
  context: () => {
    if (typeof window === "undefined" || !getToken()) return null;
    const scope = internalMeasurementConsentScope();
    if (!scope) return null;
    const identity = getOrCreateAnalyticsIdentity();
    return identity
      ? {
          scope,
          visitor_id: identity.visitorId,
          session_id: identity.sessionId,
        }
      : null;
  },
  send: async (body, signal) => {
    const source = getPublicApiSource();
    if (!source) return;
    const token = getBearerToken();
    await fetch(`${source.origin}/api/public/analytics/distribution-exposure/action`, {
      method: "POST",
      body: JSON.stringify(body),
      signal,
      keepalive: true,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...USER_COOKIE_AUTH_HEADERS,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  },
});

export const prepareDistributionVideoAction = transport.prepare;
