"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createFeedDeliverySession,
  type FeedDeliverySnapshot,
} from "@/api/req/community/feed-delivery-session";
import { createFeedDocumentFlows } from "@/api/req/community/feed-document-flows";
import { createCommunityFeedFlowController, currentFeedOwner } from "@/api/req/community/feed-flow";
import type { FeedFlowContext } from "@/api/req/community/feed-flow-contract";
import {
  distributionObservationFinished,
  subscribeDistributionObservations,
} from "@/components/analytics/distribution-observation-events";
import { subscribeDistributionPlaybackProtection } from "@/components/analytics/distribution-playback-protection";
import {
  type ContentExclusions,
  EMPTY_CONTENT_EXCLUSIONS,
} from "@/components/content-preferences/content-exclusion-filter";
import { useLearningGeneration } from "@/components/content-preferences/use-learning-generation";
import { useMeasurementScope } from "@/components/privacy/measurement-boundary";
import { ANALYTICS_SESSION_READY_EVENT } from "@/utils/analytics-session";

const initial: FeedDeliverySnapshot = {
  status: "loading",
  videos: [],
  revision: 0,
  loadingMore: false,
  hasNext: true,
  error: false,
};
const fallback: FeedDeliverySnapshot = { ...initial, status: "fallback", hasNext: false };
type Session = ReturnType<typeof createFeedDeliverySession>;

const documentFlows = createFeedDocumentFlows({
  read: (key) => sessionStorage.getItem(key),
  write: (key, value) => sessionStorage.setItem(key, value),
  remove: (key) => sessionStorage.removeItem(key),
  createId: () => crypto.randomUUID(),
});

export function useAdaptiveCommunityFeed(
  enabled: boolean,
  communitySlug?: string | null,
  exclusions: ContentExclusions = EMPTY_CONTENT_EXCLUSIONS,
) {
  const scope = useMeasurementScope();
  const generation = useLearningGeneration();
  const key = enabled && scope ? JSON.stringify([scope, generation, communitySlug ?? null]) : null;
  const session = useRef<Session | null>(null);
  const [value, setValue] = useState<{ key: string | null; snapshot: FeedDeliverySnapshot }>({
    key: null,
    snapshot: fallback,
  });
  useEffect(() => {
    if (!key) return;
    const owner = currentFeedOwner();
    const context: FeedFlowContext = communitySlug
      ? { surface: "community", communitySlug }
      : { surface: "home" };
    const storageKey = `lectum.feed-flow:${owner}:${JSON.stringify(context)}`;
    const descriptor = owner ? documentFlows.get(storageKey) : { stateId: crypto.randomUUID() };
    const id = descriptor.stateId;
    const controller = createCommunityFeedFlowController(id, context, descriptor.previousStateId);
    const flow = createFeedDeliverySession(controller, distributionObservationFinished);
    session.current = flow;
    const unsubscribe = flow.subscribe(() => {
      if (controller.isDisabled() && owner === currentFeedOwner()) {
        documentFlows.clear(storageKey, id);
      }
      setValue({ key, snapshot: flow.getSnapshot() });
    });
    const unobserve = subscribeDistributionObservations(() => flow.observationChanged());
    const unprotect = subscribeDistributionPlaybackProtection(() => {
      flow.observationChanged();
      if (currentFeedOwner() === owner && document.visibilityState === "visible")
        void flow.resume();
    });
    const sessionReady = () => {
      if (currentFeedOwner() === owner) flow.sessionReady();
    };
    const resume = () => {
      if (document.visibilityState !== "visible") return;
      if (currentFeedOwner() !== owner) {
        flow.dispose();
        session.current = null;
        setValue({ key, snapshot: fallback });
        return;
      }
      void flow.resume();
    };
    window.addEventListener("pageshow", resume);
    window.addEventListener(ANALYTICS_SESSION_READY_EVENT, sessionReady);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    void flow.start();
    return () => {
      unsubscribe();
      unobserve();
      unprotect();
      flow.dispose();
      session.current = null;
      window.removeEventListener("pageshow", resume);
      window.removeEventListener(ANALYTICS_SESSION_READY_EVENT, sessionReady);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [key, communitySlug]);
  useEffect(() => {
    const flow = session.current;
    if (key && flow?.setExclusions(exclusions, !communitySlug)) void flow.resume();
  }, [key, communitySlug, exclusions]);
  const snapshot = !key ? fallback : value.key === key ? value.snapshot : initial;
  const loadMore = useCallback(
    () => session.current?.loadMore() ?? Promise.resolve({ pending: true }),
    [],
  );
  return {
    ...snapshot,
    active: snapshot.status === "active",
    probing: snapshot.status === "loading",
    loadMore,
  };
}
