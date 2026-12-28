import { type CallEndpointParams, callEndpoint } from "@/api/generator";
import { handleReq } from "@/api/handle";
import { getOrCreateAnalyticsIdentity } from "@/components/analytics/storage";
import { hasInternalMeasurementConsent } from "@/components/privacy/internal-measurement";

export async function measuredCommunityDelivery<T>(
  endpoint: Pick<CallEndpointParams, "route" | "query" | "params">,
  scope?: string | null,
): Promise<T | null> {
  if (!scope || !hasInternalMeasurementConsent(scope)) return null;
  const identity = getOrCreateAnalyticsIdentity();
  if (!identity) return null;
  try {
    const response = await handleReq<T>({
      ...callEndpoint({
        ...endpoint,
        method: "POST",
        body: {
          visitor_id: identity.visitorId,
          session_id: identity.sessionId,
          measurement_allowed: true,
        },
      }),
      hideError: true,
      signOutOnUnauthorized: false,
    });
    const current = getOrCreateAnalyticsIdentity();
    return hasInternalMeasurementConsent(scope) &&
      current?.visitorId === identity.visitorId &&
      current.sessionId === identity.sessionId
      ? response
      : null;
  } catch {
    // An older backend or a failed measurement route must not block reading.
    return null;
  }
}
