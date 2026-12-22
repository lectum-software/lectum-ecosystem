"use client";

import { useEffect, useRef, useState } from "react";
import { sendFeedFlowRequest } from "@/api/req/community/feed-flow-transport";
import {
  type PresentationDeliveryRequest,
  presentationDeliveryOwner,
  requestPresentationDelivery,
} from "@/api/req/directory/presentation-delivery-client";
import { internalMeasurementConsentScope } from "@/components/privacy/internal-measurement";
import { useMeasurementScope } from "@/components/privacy/measurement-boundary";
import { ANALYTICS_SESSION_READY_EVENT } from "@/utils/analytics-session";
import { resolvePublicMediaUrl } from "@/utils/media";
import { getOrCreateAnalyticsIdentity } from "./storage";
import { usePresentationExposureTracking } from "./use-presentation-exposure-tracking";

function currentIdentity() {
  if (typeof window === "undefined") return null;
  const scope = internalMeasurementConsentScope();
  if (!scope) return null;
  const identity = getOrCreateAnalyticsIdentity();
  return identity
    ? { scope, visitor_id: identity.visitorId, session_id: identity.sessionId }
    : null;
}

export function usePresentationDelivery({
  professionalId,
  mediaUrl,
  surface,
  active = true,
}: Omit<PresentationDeliveryRequest, "mediaUrl"> & { mediaUrl?: string | null; active?: boolean }) {
  const consentScope = useMeasurementScope();
  const key = JSON.stringify([consentScope, professionalId, mediaUrl, surface]);
  const [delivery, setDelivery] = useState<{
    key: string;
    owner: string;
    exposureId: string;
  } | null>(null);
  const cached = useRef<typeof delivery>(null);
  useEffect(() => {
    if (!active || !consentScope || !mediaUrl) return;
    let controller: AbortController | null = null;
    let disposed = false;
    const load = async () => {
      if (disposed) return;
      const owner = presentationDeliveryOwner(currentIdentity());
      if (cached.current?.key === key && cached.current.owner === owner) return;
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const result = await requestPresentationDelivery(
        { professionalId, mediaUrl, surface },
        AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
        {
          identity: currentIdentity,
          normalizeMedia: resolvePublicMediaUrl,
          send: (body, signal, assertCurrent) =>
            sendFeedFlowRequest(
              "/api/private/directory/psychologists/presentation-delivery",
              body,
              signal,
              assertCurrent,
            ),
        },
      );
      if (request.signal.aborted || disposed) return;
      cached.current = result ? { key, owner: result.owner, exposureId: result.exposureId } : null;
      setDelivery(cached.current);
    };
    void load();
    const refresh = () => {
      void load();
    };
    window.addEventListener(ANALYTICS_SESSION_READY_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      controller?.abort();
      window.removeEventListener(ANALYTICS_SESSION_READY_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [active, consentScope, key, mediaUrl, professionalId, surface]);
  const exposureId =
    active &&
    consentScope &&
    delivery?.key === key &&
    delivery.owner === presentationDeliveryOwner(currentIdentity())
      ? delivery.exposureId
      : undefined;
  const handleVideoReady = usePresentationExposureTracking(exposureId);
  return { exposureId, handleVideoReady };
}
