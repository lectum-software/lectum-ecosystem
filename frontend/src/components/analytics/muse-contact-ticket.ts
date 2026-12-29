import { callEndpoint } from "@/api/generator";
import { handleReq } from "@/api/handle";
import { guestMeasurementToken } from "@/components/privacy/attribution-client";
import { hasInternalMeasurementConsent } from "@/components/privacy/internal-measurement";
import { museContactSnapshot } from "./muse-contact";
import { prepareContactPayload } from "./muse-contact-prepare";
export async function prepareMuseContact(id: string, scope: string | null) {
  if (!scope || !hasInternalMeasurementConsent(scope)) return null;
  const raw = museContactSnapshot(true, Number(scope.slice(scope.lastIndexOf(":") + 1)));
  if (!raw) return null;
  const guest = guestMeasurementToken();
  const { getOrCreateAnalyticsIdentity } = await import("./storage");
  const identity = getOrCreateAnalyticsIdentity();
  if (!identity || !hasInternalMeasurementConsent(scope)) return null;
  try {
    return await prepareContactPayload(
      { raw, guest },
      {
        allowed: () => hasInternalMeasurementConsent(scope),
        guest: guestMeasurementToken,
        now: Date.now,
        issue: () =>
          handleReq<{ ticket_id: string; expires_at: string; smoke: boolean }>({
            ...callEndpoint({
              route: "/api/private/directory/psychologists/:id/muse-intent",
              params: { id },
              method: "POST",
              body: {
                visitor_id: identity.visitorId,
                session_id: identity.sessionId,
                measurement_allowed: true,
                ...(guest ? { guest_token: guest } : {}),
              },
            }),
            hideError: true,
            signOutOnUnauthorized: false,
          }),
      },
    );
  } catch {
    return null;
  }
}
