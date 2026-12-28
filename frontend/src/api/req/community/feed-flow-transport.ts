import { USER_COOKIE_AUTH_HEADERS } from "@/api/auth-cookie";
import { getBearerToken, getToken } from "@/hooks/cookies/token";
import { fingerprint } from "@/utils/fingerprint";
import { getPublicApiSource } from "@/utils/public-asset-sources";

export async function sendFeedFlowRequest(
  path:
    | "/api/private/community/feed/distribution"
    | "/api/private/community/feed/distribution?presentation=v1"
    | "/api/private/directory/psychologists/presentation-delivery"
    | "/api/private/posts/video-delivery"
    | "/api/public/analytics/distribution-exposure/reset-learning"
    | "/api/public/analytics/distribution-exposure/close",
  body: unknown,
  signal: AbortSignal,
  assertCurrent: () => void,
) {
  assertCurrent();
  const source = getPublicApiSource();
  if (!source) return { status: 503, data: null };
  const session = getToken();
  const token = getBearerToken();
  const device = session ? await fingerprint() : null;
  assertCurrent();
  if (session !== getToken()) return { status: 503, data: null };
  const response = await fetch(`${source.origin}${path}`, {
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
  const data: unknown =
    response.status === 200 || response.status === 409 ? await response.json() : null;
  assertCurrent();
  return { status: response.status, data };
}
