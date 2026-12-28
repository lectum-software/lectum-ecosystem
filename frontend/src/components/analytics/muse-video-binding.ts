import { USER_COOKIE_AUTH_HEADERS } from "@/api/auth-cookie";
import { getBearerToken, getToken } from "@/hooks/cookies/token";
import { getPublicApiSource } from "@/utils/public-asset-sources";
import { observeMuseVideo } from "./muse-video-observer";
import { createVideoMeasurementTransport } from "./muse-video-transport";

export function bindMuseVideoMeasurement(
  video: HTMLVideoElement,
  exposureId: string,
  identity: { visitorId: string; sessionId: string },
  permitted: () => boolean,
) {
  if (process.env.NEXT_PUBLIC_MUSE_VIDEO_MEASUREMENT_ENABLED !== "true" || !permitted())
    return () => {};
  const source = getPublicApiSource();
  if (!source) return () => {};
  const authenticated = Boolean(getToken());
  const transport = createVideoMeasurementTransport({
    permitted,
    send: (snapshot, signal) => {
      const token = authenticated ? getBearerToken() : null;
      const body = JSON.stringify({
        visitor_id: identity.visitorId,
        session_id: identity.sessionId,
        measurement_allowed: true,
        snapshot,
      });
      return fetch(`${source.origin}/api/public/analytics/distribution-exposure/measurement`, {
        method: "POST",
        body,
        signal,
        credentials: authenticated ? "include" : "omit",
        keepalive: new TextEncoder().encode(body).byteLength <= 48000,
        headers: {
          "Content-Type": "application/json",
          ...(authenticated ? USER_COOKIE_AUTH_HEADERS : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    },
  });
  // No promise is returned to playback, navigation or the distribution barrier.
  try {
    return observeMuseVideo({
      video,
      exposureId,
      permitted,
      emit: (snapshot) => transport.enqueue(snapshot),
    });
  } catch {
    transport.stop();
    return () => {};
  }
}
