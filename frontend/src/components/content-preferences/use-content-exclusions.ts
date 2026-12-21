"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useHiddenProfessionals } from "@/api/callers/account/hidden-professionals";
import { useHiddenThemes } from "@/api/callers/account/hidden-themes";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import {
  type ContentExclusions,
  contentExclusionsKey,
  EMPTY_CONTENT_EXCLUSIONS,
} from "./content-exclusion-filter";
import {
  GUEST_EXCLUSIONS_CHANGED,
  parseGuestContentExclusions,
  readGuestContentExclusions,
} from "./guest-content-exclusions";

export function useContentExclusions(enabled: boolean) {
  const hasToken = useAuthTokenPresence();
  const userId = useAppSelector((state) => state.user?.id ?? null);
  const owner = enabled ? (hasToken ? (userId ? `account:${userId}` : null) : "guest") : null;
  const professionals = useHiddenProfessionals(hasToken ? (userId ?? "") : "", Boolean(owner));
  const themes = useHiddenThemes(hasToken ? (userId ?? "") : "", Boolean(owner));
  const client = useQueryClient();
  const previous = useRef<{ owner: string; key: string } | null>(null);
  const subscribeGuest = useCallback(
    (changed: () => void) => {
      if (owner !== "guest") return () => {};
      window.addEventListener("storage", changed);
      window.addEventListener("focus", changed);
      window.addEventListener(GUEST_EXCLUSIONS_CHANGED, changed);
      return () => {
        window.removeEventListener("storage", changed);
        window.removeEventListener("focus", changed);
        window.removeEventListener(GUEST_EXCLUSIONS_CHANGED, changed);
      };
    },
    [owner],
  );
  const guestSnapshot = useSyncExternalStore(
    subscribeGuest,
    () => (owner === "guest" ? JSON.stringify(readGuestContentExclusions()) : null),
    () => null,
  );
  const value = useMemo<ContentExclusions>(() => {
    if (!owner) return EMPTY_CONTENT_EXCLUSIONS;
    if (owner === "guest") {
      const guest = guestSnapshot ? parseGuestContentExclusions(JSON.parse(guestSnapshot)) : null;
      return guest
        ? {
            professionalIds: guest.hiddenProfessionalIds,
            communityIds: guest.hiddenCommunityIds,
          }
        : EMPTY_CONTENT_EXCLUSIONS;
    }
    return {
      professionalIds: professionals.data?.professionalIds ?? [],
      communityIds: themes.data?.communityIds ?? [],
    };
  }, [owner, guestSnapshot, professionals.data, themes.data]);
  const key = contentExclusionsKey(value);
  useEffect(() => {
    const prior = previous.current;
    previous.current = owner ? { owner, key } : null;
    if (!owner || prior?.owner !== owner || prior.key === key) return;
    // Refresh recommendations only; do not rewrite direct post/profile caches.
    void client.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === "community" &&
        (query.queryKey[1] === "feed" || query.queryKey[2] === "posts"),
    });
  }, [client, owner, key]);
  return value;
}
