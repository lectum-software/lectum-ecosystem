import { getBrowserStorage } from "@/utils/browser-storage";
import { readMuseEntry } from "./muse-entry";
import { getOrCreateAnalyticsIdentity } from "./storage";

// Nothing is inspected or collected while the feature/permission gate is off.
export function museContactSnapshot(allowed: boolean, permissionSince = 0): string | undefined {
  if (
    process.env.NEXT_PUBLIC_MUSE_CONTACT_CAPTURE_ENABLED !== "true" ||
    !allowed ||
    typeof window === "undefined"
  )
    return undefined;
  const identity = getOrCreateAnalyticsIdentity();
  if (!identity) return undefined;
  return JSON.stringify({
    event_id: crypto.randomUUID(),
    session_id: identity.sessionId,
    path: window.location.pathname,
    click_ids: readMuseEntry(
      getBrowserStorage("sessionStorage"),
      identity.sessionId,
      permissionSince,
    ),
  });
}
