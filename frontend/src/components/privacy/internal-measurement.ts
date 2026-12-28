import { getToken } from "@/hooks/cookies/token";
import { store } from "@/store";
import { localCampaignConsentScope } from "./use-choice";

export function internalMeasurementConsentScope() {
  const authenticated = Boolean(getToken());
  const userId = authenticated ? store.getState().user?.id || null : null;
  if (authenticated && !userId) return null;
  return localCampaignConsentScope(userId);
}

export function hasInternalMeasurementConsent(expectedScope?: string | null) {
  const scope = internalMeasurementConsentScope();
  return scope !== null && (expectedScope === undefined || scope === expectedScope);
}
