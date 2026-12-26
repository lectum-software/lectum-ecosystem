"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { SavedThemePreferences } from "@/api/req/account/content-preferences";
import { registerNavigationPromptGuard } from "@/components/onboarding/navigation-prompt-timing";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;
const noChange = () => {};
const empty: string[] = [];

export function useHomeThemeOnboarding(enabled: boolean, sessionUserId: string | null) {
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const hasToken = useAuthTokenPresence();
  const userId = hasToken ? sessionUserId : null;
  const sessionReady = hydrated && (!hasToken || Boolean(userId));
  const owner = enabled && sessionReady ? (userId ?? "guest") : null;
  const [resolution, setResolution] = useState<{
    owner: string;
    preferences: SavedThemePreferences | null;
  } | null>(null);
  const onResolution = useCallback(
    (preferences: SavedThemePreferences | null) => {
      if (owner) setResolution({ owner, preferences });
    },
    [owner],
  );
  const resolved = owner !== null && resolution?.owner === owner;
  const preferences = resolved ? resolution.preferences : null;
  // Resolving saved preferences must not require answering an optional prompt.
  const ready = !enabled || resolved;
  const promptPending = enabled && (!resolved || preferences?.action === "unselected");
  useEffect(() => {
    if (promptPending) return registerNavigationPromptGuard(() => false);
  }, [promptPending]);
  return {
    ready,
    communityIds: preferences?.action === "select" ? preferences.communityIds : empty,
    props: enabled ? { userId, sessionReady, onPreferencesChanged: noChange, onResolution } : null,
  };
}
