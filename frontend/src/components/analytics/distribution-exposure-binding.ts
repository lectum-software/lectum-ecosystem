import { USER_COOKIE_AUTH_HEADERS } from "@/api/auth-cookie";
import { hasInternalMeasurementConsent } from "@/components/privacy/internal-measurement";
import { getBearerToken, getToken } from "@/hooks/cookies/token";
import { getPublicApiSource } from "@/utils/public-asset-sources";
import { createExposureTransport } from "./distribution-exposure-transport";
import { waitForObservationDelivery } from "./distribution-observation-barrier";
import {
  markDistributionObservationFinished,
  subscribeDistributionObservations,
} from "./distribution-observation-events";
import { createObservationFinalizer } from "./distribution-observation-finalizer";
import {
  DistributionPlaybackAccumulator,
  observeDistributionPlayback,
} from "./distribution-playback";
import { createPlaybackOwnership } from "./distribution-playback-ownership";
import { protectDistributionPlayback } from "./distribution-playback-protection";
import {
  createPlaybackReliability,
  sendCompatibleClosure,
} from "./distribution-playback-reliability";
import { bindMuseVideoMeasurement } from "./muse-video-binding";
import { getOrCreateAnalyticsIdentity } from "./storage";

type Binding = {
  accumulator: DistributionPlaybackAccumulator;
  startedAt: number;
  transport: ReturnType<typeof createExposureTransport>;
  ownership: ReturnType<typeof createPlaybackOwnership<HTMLVideoElement>>;
  finalizer: ReturnType<typeof createObservationFinalizer>;
};

const bindings = new Map<string, Binding>();
let bindingScope: string | null = null;

subscribeDistributionObservations((exposureId) => {
  void bindings.get(exposureId)?.finalizer.finish();
});

export async function settleDistributionExposure(exposureId: string) {
  const binding = bindings.get(exposureId);
  // No playback is neutral; it must not be fabricated as a qualified exposure.
  if (!binding) return true;
  const identity = getOrCreateAnalyticsIdentity();
  if (!identity) return false;
  binding.transport.enqueue({
    exposureId,
    visitor_id: identity.visitorId,
    session_id: identity.sessionId,
    measurement_allowed: true,
    intervals: binding.accumulator.snapshot(),
  });
  return binding.transport.waitUntilSettled();
}

const clearBindings = () => {
  for (const binding of bindings.values()) {
    binding.transport.stop();
    binding.finalizer.dispose();
    binding.ownership.dispose();
    binding.accumulator.clear();
  }
  bindings.clear();
};

export async function settleDistributionObservations(signal: AbortSignal) {
  if (signal.aborted) return;
  const deliveries: Promise<unknown>[] = [];
  for (const [exposureId, binding] of bindings) {
    deliveries.push(settleDistributionExposure(exposureId));
    const closing = binding.finalizer.pendingCompletion();
    if (closing) deliveries.push(closing);
  }
  await waitForObservationDelivery(deliveries, signal);
}

// IDs come from the server delivery, never from a video URL or a browser-generated ID.
export function bindDistributionExposure(
  video: HTMLVideoElement,
  exposureId: string | null,
  consentScope: string | null,
) {
  if (!exposureId || exposureId.length > 128 || !consentScope) return () => {};
  if (!hasInternalMeasurementConsent(consentScope)) return () => {};
  const identity = getOrCreateAnalyticsIdentity();
  const source = getPublicApiSource();
  const win = video.ownerDocument.defaultView;
  if (!identity || !source || !win) return () => {};
  const scope = JSON.stringify([consentScope, identity.visitorId, identity.sessionId]);
  if (scope !== bindingScope) {
    clearBindings();
    bindingScope = scope;
  }
  const permitted = () => {
    if (bindingScope !== scope || !hasInternalMeasurementConsent(consentScope)) return false;
    const current = getOrCreateAnalyticsIdentity();
    return current?.visitorId === identity.visitorId && current.sessionId === identity.sessionId;
  };
  let binding = bindings.get(exposureId);
  if (!binding) {
    // Do not evict and restart an ID: that would break cumulative evidence on remount.
    // Saturation only disables further collection in this document, never playback.
    if (bindings.size >= 100) return () => {};
    const authenticated = Boolean(getToken());
    const accumulator = new DistributionPlaybackAccumulator();
    const reliability = createPlaybackReliability(() => accumulator.snapshot().length > 0);
    binding = {
      finalizer: createObservationFinalizer({
        permitted,
        settle: () => settleDistributionExposure(exposureId),
        send: (signal) => {
          const token = authenticated ? getBearerToken() : null;
          return sendCompatibleClosure(
            (payload) =>
              fetch(`${source.origin}/api/public/analytics/distribution-exposure/finish`, {
                method: "POST",
                signal,
                credentials: authenticated ? "include" : "omit",
                keepalive: true,
                headers: {
                  "Content-Type": "application/json",
                  ...(authenticated ? USER_COOKIE_AUTH_HEADERS : {}),
                  ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify(payload),
              }),
            {
              exposureId,
              visitor_id: identity.visitorId,
              session_id: identity.sessionId,
              measurement_allowed: true,
            },
            reliability.read(),
            permitted,
          );
        },
      }),
      accumulator,
      startedAt: win.performance.now(),
      ownership: createPlaybackOwnership<HTMLVideoElement>((target) => {
        const protection = protectDistributionPlayback(exposureId, target);
        const stopMuse = bindMuseVideoMeasurement(target, exposureId, identity, permitted);
        const detachReliability = reliability.bind(target);
        const stop = observeDistributionPlayback({
          video: target,
          accumulator: currentBinding.accumulator,
          startedAt: currentBinding.startedAt,
          onPassed: () => {
            protection.finish();
            markDistributionObservationFinished(exposureId);
          },
          permitted: () => {
            if (permitted()) return true;
            currentBinding.transport.stop();
            return false;
          },
          onSnapshot: (intervals) =>
            currentBinding.transport.enqueue({
              exposureId,
              visitor_id: identity.visitorId,
              session_id: identity.sessionId,
              measurement_allowed: true,
              intervals,
            }),
        });
        return () => {
          stop();
          stopMuse();
          detachReliability();
          protection.detach();
        };
      }),
      transport: createExposureTransport({
        permitted,
        send: (snapshot, signal) => {
          const token = authenticated ? getBearerToken() : null;
          const body = JSON.stringify(snapshot);
          return fetch(`${source.origin}/api/public/analytics/distribution-exposure`, {
            method: "POST",
            body,
            signal,
            credentials: authenticated ? "include" : "omit",
            // Larger cumulative snapshots use normal fetch, not a truncated beacon.
            keepalive: new TextEncoder().encode(body).byteLength <= 48_000,
            headers: {
              "Content-Type": "application/json",
              ...(authenticated ? USER_COOKIE_AUTH_HEADERS : {}),
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
        },
      }),
    };
    bindings.set(exposureId, binding);
  }
  const currentBinding: Binding = binding;
  const ended = () => markDistributionObservationFinished(exposureId);
  video.addEventListener("ended", ended);
  const detach = binding.ownership.attach(video);
  return () => {
    video.removeEventListener("ended", ended);
    detach();
  };
}
