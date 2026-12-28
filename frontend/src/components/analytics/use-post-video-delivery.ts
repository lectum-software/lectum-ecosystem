"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { sendFeedFlowRequest } from "@/api/req/community/feed-flow-transport";
import { presentationDeliveryOwner } from "@/api/req/directory/presentation-delivery-client";
import {
  type PostVideoDeliveryRequest,
  requestPostVideoDelivery,
} from "@/api/req/posts/video-delivery-client";
import { subscribeLearningGeneration } from "@/components/content-preferences/learning-generation";
import { currentLearningScope } from "@/components/content-preferences/use-learning-generation";
import { internalMeasurementConsentScope } from "@/components/privacy/internal-measurement";
import { useMeasurementScope } from "@/components/privacy/measurement-boundary";
import { ANALYTICS_SESSION_READY_EVENT } from "@/utils/analytics-session";
import { resolvePublicMediaUrl } from "@/utils/media";
import { getOrCreateAnalyticsIdentity } from "./storage";

type ReceiptBinding = { key: string; owner: string | null; valid: boolean };
// Keep first-observation ownership across slide remounts; an invalid ID cannot be re-adopted.
const receiptBindings = new Map<string, ReceiptBinding>();

function reusableReceipt(exposureId: string, key: string, owner: string | null) {
  if (typeof window === "undefined") return undefined;
  let binding = receiptBindings.get(exposureId);
  if (!binding) {
    binding = { key, owner, valid: Boolean(owner) };
    receiptBindings.set(exposureId, binding);
  }
  if (binding.key !== key || binding.owner !== owner || !owner) binding.valid = false;
  return binding.valid ? exposureId : undefined;
}

function currentIdentity(expectedScope: string | null) {
  if (typeof window === "undefined") return null;
  const scope = internalMeasurementConsentScope();
  if (!scope || scope !== expectedScope) return null;
  const identity = getOrCreateAnalyticsIdentity();
  return identity
    ? { scope, visitor_id: identity.visitorId, session_id: identity.sessionId }
    : null;
}

export function usePostVideoDelivery({
  professionalId,
  postId,
  replyId,
  mediaId,
  mediaUrl,
  active = true,
  existingExposureId,
}: Omit<PostVideoDeliveryRequest, "mediaUrl"> & {
  mediaUrl?: string | null;
  active?: boolean;
  existingExposureId?: string;
}) {
  const consentScope = useMeasurementScope();
  const learningScope = useSyncExternalStore(
    subscribeLearningGeneration,
    currentLearningScope,
    () => "loading",
  );
  const key = JSON.stringify([
    consentScope,
    learningScope,
    professionalId,
    postId,
    replyId,
    mediaId,
    resolvePublicMediaUrl(mediaUrl),
  ]);
  const [delivery, setDelivery] = useState<{
    key: string;
    owner: string;
    exposureId: string;
  } | null>(null);
  const cached = useRef<typeof delivery>(null);
  const owner =
    consentScope && learningScope !== "loading" && (active || existingExposureId || delivery)
      ? presentationDeliveryOwner(currentIdentity(consentScope))
      : null;
  const existing = existingExposureId ? reusableReceipt(existingExposureId, key, owner) : undefined;
  const accepted = delivery ? reusableReceipt(delivery.exposureId, key, owner) : undefined;
  useEffect(() => {
    if (!active || !consentScope || !mediaUrl || learningScope === "loading") return;
    let controller: AbortController | null = null;
    let disposed = false;
    const load = async () => {
      if (disposed || learningScope !== currentLearningScope()) return;
      const owner = presentationDeliveryOwner(currentIdentity(consentScope));
      const existing = existingExposureId
        ? reusableReceipt(existingExposureId, key, owner)
        : undefined;
      if (existing && owner) {
        controller?.abort();
        if (
          cached.current?.exposureId === existing &&
          cached.current.key === key &&
          cached.current.owner === owner
        )
          return;
        cached.current = { key, owner, exposureId: existing };
        setDelivery(cached.current);
        return;
      }
      if (
        cached.current?.key === key &&
        cached.current.owner === owner &&
        reusableReceipt(cached.current.exposureId, key, owner)
      )
        return;
      controller?.abort();
      if (cached.current) reusableReceipt(cached.current.exposureId, key, owner);
      cached.current = null;
      setDelivery(null);
      if (!owner) return;
      const request = new AbortController();
      controller = request;
      const result = await requestPostVideoDelivery(
        { professionalId, postId, replyId, mediaId, mediaUrl },
        AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
        {
          identity: () =>
            learningScope === currentLearningScope() ? currentIdentity(consentScope) : null,
          normalizeMedia: resolvePublicMediaUrl,
          send: (body, signal, assertCurrent) =>
            sendFeedFlowRequest("/api/private/posts/video-delivery", body, signal, assertCurrent),
        },
      );
      if (request.signal.aborted || disposed || learningScope !== currentLearningScope()) return;
      if (result) receiptBindings.set(result.exposureId, { key, owner: result.owner, valid: true });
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
  }, [
    active,
    consentScope,
    learningScope,
    key,
    professionalId,
    postId,
    replyId,
    mediaId,
    mediaUrl,
    existingExposureId,
  ]);
  if (!active || !consentScope) return undefined;
  if (existing) return existing;
  return delivery?.key === key && delivery.owner === owner ? accepted : undefined;
}
