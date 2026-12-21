import { USER_COOKIE_AUTH_HEADERS } from "@/api/auth-cookie";
import { getOrCreateAnalyticsIdentity } from "@/components/analytics/storage";
import { internalMeasurementConsentScope } from "@/components/privacy/internal-measurement";
import { getBearerToken, getToken } from "@/hooks/cookies/token";
import { fingerprint } from "@/utils/fingerprint";
import { getPublicApiSource } from "@/utils/public-asset-sources";
import { createFeedFlowClient } from "./feed-flow-client";
import type { FeedFlowContext } from "./feed-flow-contract";
import { createFeedFlowController } from "./feed-flow-controller";

function currentFeedIdentity() {
  if (typeof window === "undefined") return null;
  const scope = internalMeasurementConsentScope();
  if (!scope) return null;
  const identity = getOrCreateAnalyticsIdentity();
  return identity
    ? { scope, visitor_id: identity.visitorId, session_id: identity.sessionId }
    : null;
}

export function createCommunityFeedFlowController(stateId: string, context: FeedFlowContext) {
  return createFeedFlowController({
    stateId,
    context,
    client: createCommunityFeedFlowClient(),
    owner: () => {
      const identity = currentFeedIdentity();
      return identity ? JSON.stringify(identity) : null;
    },
  });
}

export function createCommunityFeedFlowClient() {
  return createFeedFlowClient({
    identity: currentFeedIdentity,
    send: async (body, signal, assertCurrent) => {
      assertCurrent();
      const source = getPublicApiSource();
      if (!source) return { status: 503, data: null };
      const session = getToken();
      const token = getBearerToken();
      const device = session ? await fingerprint() : null;
      assertCurrent();
      if (session !== getToken()) return { status: 503, data: null };
      const response = await fetch(`${source.origin}/api/private/community/feed/distribution`, {
        method: "POST",
        signal,
        cache: "no-store",
        credentials: session ? "include" : "omit",
        headers: {
          "Content-Type": "application/json",
          ...(session ? USER_COOKIE_AUTH_HEADERS : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(device ? { "x-device": device } : {}),
        },
        body: JSON.stringify(body),
      });
      assertCurrent();
      return {
        status: response.status,
        data: response.status === 200 || response.status === 409 ? await response.json() : null,
      };
    },
  });
}
