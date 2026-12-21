"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  readThemePreferences,
  type SavedThemePreferences,
  saveThemePreferences,
} from "@/api/req/account/content-preferences";
import { HomeThemeSelection } from "./home-theme-selection";
import { readLocalThemePreferences, rememberThemePreferences } from "./theme-preference-storage";
import type { ThemeSelection } from "./theme-selection-policy";

export function ThemeSelectionOnboarding({
  userId,
  sessionReady,
  onPreferencesChanged,
  onResolution,
}: {
  userId: string | null;
  sessionReady: boolean;
  onPreferencesChanged: (communityIds: string[]) => void;
  onResolution?: (preferences: SavedThemePreferences | null) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const identity = userId ?? "guest";
  const contextKey = `${identity}:${pathname}:${sessionReady}`;
  const context = useMemo(() => ({ key: contextKey }), [contextKey]);
  const currentContext = useRef<{ key: string } | null>(null);
  useLayoutEffect(() => {
    currentContext.current = context;
    return () => {
      currentContext.current = null;
    };
  }, [context]);
  const [resolved, setResolved] = useState<{
    context: { key: string };
    preferences: SavedThemePreferences;
  } | null>(null);
  const notifyRef = useRef(onPreferencesChanged);
  const resolutionRef = useRef(onResolution);
  useLayoutEffect(() => {
    notifyRef.current = onPreferencesChanged;
    resolutionRef.current = onResolution;
  }, [onPreferencesChanged, onResolution]);

  useEffect(() => {
    if (!sessionReady || pathname !== "/") return;
    let cancelled = false;
    const controller = new AbortController();
    const assertCurrent = () => {
      if (cancelled || currentContext.current !== context) throw new Error("Context changed");
    };
    void (async () => {
      try {
        // Account state is authoritative. Never copy a guest's sensitive choices
        // into a signed-in account automatically on a shared browser.
        const preferences = userId
          ? await readThemePreferences(controller.signal, assertCurrent)
          : (readLocalThemePreferences(null) ?? {
              action: "unselected" as const,
              communityIds: [],
            });
        if (cancelled || currentContext.current !== context) return;
        setResolved({ context, preferences });
        resolutionRef.current?.(preferences);
        notifyRef.current(preferences.action === "select" ? preferences.communityIds : []);
      } catch {
        // API outage or an older backend is not proof that preferences are absent.
        if (!cancelled && currentContext.current === context) {
          setResolved(null);
          resolutionRef.current?.(null);
        }
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [context, pathname, sessionReady, userId]);

  const persist = async (selection: ThemeSelection | null) => {
    const assertCurrent = () => {
      if (currentContext.current !== context) throw new Error("Context changed");
    };
    assertCurrent();
    const payload = selection
      ? { action: "select" as const, communityIds: selection.communityIds }
      : { action: "skip" as const, communityIds: [] };
    const preferences = userId
      ? await saveThemePreferences(payload, assertCurrent)
      : rememberThemePreferences(null, payload);
    if (currentContext.current !== context) return;
    setResolved({ context, preferences });
    resolutionRef.current?.(preferences);
    notifyRef.current(preferences.action === "select" ? preferences.communityIds : []);
  };

  if (
    !sessionReady ||
    pathname !== "/" ||
    resolved?.context !== context ||
    resolved.preferences.action !== "unselected"
  )
    return null;

  return (
    <HomeThemeSelection
      key={identity}
      onConfirm={persist}
      onSkip={() => persist(null)}
      onComplete={(destination) => {
        if (currentContext.current !== context) return;
        // Redirect only after this explicit confirmation, never during hydration.
        if (destination && destination !== pathname) router.push(destination);
      }}
    />
  );
}
