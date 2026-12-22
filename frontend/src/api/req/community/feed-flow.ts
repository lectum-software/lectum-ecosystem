import {
  settleDistributionExposure,
  settleDistributionObservations,
} from "@/components/analytics/distribution-exposure-binding";
import { distributionObservationFinished } from "@/components/analytics/distribution-observation-events";
import { distributionPlaybackProtected } from "@/components/analytics/distribution-playback-protection";
import { getOrCreateAnalyticsIdentity } from "@/components/analytics/storage";
import { readGuestContentExclusions } from "@/components/content-preferences/guest-content-exclusions";
import { readLocalThemePreferences } from "@/components/content-preferences/theme-preference-storage";
import { currentLearningScope } from "@/components/content-preferences/use-learning-generation";
import { internalMeasurementConsentScope } from "@/components/privacy/internal-measurement";
import { getToken } from "@/hooks/cookies/token";
import { createFeedFlowClient, withLoadedVideoMemory } from "./feed-flow-client";
import type { FeedFlowContext } from "./feed-flow-contract";
import { createFeedFlowController } from "./feed-flow-controller";
import { sendFeedFlowRequest } from "./feed-flow-transport";
import { closeFeedObservation } from "./feed-observation-client";

function currentFeedIdentity() {
  if (typeof window === "undefined") return null;
  const scope = internalMeasurementConsentScope();
  if (!scope) return null;
  const identity = getOrCreateAnalyticsIdentity();
  return identity
    ? { scope, visitor_id: identity.visitorId, session_id: identity.sessionId }
    : null;
}
export const currentFeedOwner = () => {
  const identity = currentFeedIdentity();
  return identity ? JSON.stringify([identity, currentLearningScope()]) : null;
};

export function createCommunityFeedFlowController(
  stateId: string,
  context: FeedFlowContext,
  previousStateId?: string,
) {
  const owner = currentFeedOwner();
  return createFeedFlowController({
    stateId,
    previousStateId,
    context,
    owner: currentFeedOwner,
    observed: distributionObservationFinished,
    protected: distributionPlaybackProtected,
    client: {
      ...createCommunityFeedFlowClient(),
      close: async (command, signal) => {
        const identity = currentFeedIdentity();
        if (!identity || !owner || owner !== currentFeedOwner()) return { status: "unavailable" };
        const assertCurrent = () => {
          if (signal.aborted || owner !== currentFeedOwner())
            throw new Error("feed_context_changed");
        };
        if (!(await settleDistributionExposure(command.exposureId)))
          return { status: "unavailable" };
        const timeout = AbortSignal.timeout(10_000);
        const combined = AbortSignal.any([signal, timeout]);
        return closeFeedObservation(command, (body) =>
          sendFeedFlowRequest(
            "/api/public/analytics/distribution-exposure/close",
            {
              ...body,
              visitor_id: identity.visitor_id,
              session_id: identity.session_id,
              measurement_allowed: true,
            },
            combined,
            assertCurrent,
          ),
        );
      },
    },
  });
}

export function createCommunityFeedFlowClient() {
  return createFeedFlowClient({
    identity: currentFeedIdentity,
    beforeRequest: settleDistributionObservations,
    exclusions: () =>
      getToken()
        ? { hiddenCommunityIds: [], hiddenProfessionalIds: [] }
        : readGuestContentExclusions(),
    themeCommunityIds: () => {
      if (getToken()) return [];
      const preferences = readLocalThemePreferences(null);
      return preferences?.action === "select" ? preferences.communityIds : [];
    },
    send: withLoadedVideoMemory((body, signal, assertCurrent) =>
      sendFeedFlowRequest(
        "/api/private/community/feed/distribution?presentation=v1",
        body,
        signal,
        assertCurrent,
      ),
    ),
  });
}
