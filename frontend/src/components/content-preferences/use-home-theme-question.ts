"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addThemeInterest, readThemePreferences } from "@/api/req/account/content-preferences";
import { readHiddenThemes } from "@/api/req/account/hidden-themes";
import type { FeedDeliveryVideo } from "@/api/req/community/feed-delivery-session";
import { currentFeedOwner } from "@/api/req/community/feed-flow";
import { hasVisibleModalLayer } from "@/components/onboarding/modal-layer";
import { registerNavigationPromptGuard } from "@/components/onboarding/navigation-prompt-timing";
import { getToken } from "@/hooks/cookies/token";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { store } from "@/store";
import { planContextualThemeQuestion } from "./contextual-theme-question-policy";
import { claimThemeQuestion, themeQuestionWasShown } from "./contextual-theme-question-session";
import { GUEST_EXCLUSIONS_CHANGED, readGuestContentExclusions } from "./guest-content-exclusions";
import { hiddenThemesQuery } from "./hidden-themes-state";
import { themeInterestMutation, themePreferencesQuery } from "./theme-interest-state";
import {
  addGuestThemeInterest,
  readLocalThemePreferences,
  type StoredThemePreferences,
} from "./theme-preference-storage";

type Plan = NonNullable<ReturnType<typeof planContextualThemeQuestion>>;
const hasOtherPrompt = () =>
  hasVisibleModalLayer() ||
  Boolean(
    document.querySelector(
      "[data-actionable-coach-mark], [data-psychologists-coach-mark], [data-community-publish-onboarding]",
    ),
  );

export function useHomeThemeQuestion({
  enabled,
  videos,
  carouselPositions,
}: {
  enabled: boolean;
  videos: readonly FeedDeliveryVideo[];
  carouselPositions: readonly number[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasToken = useAuthTokenPresence();
  const user = useAppSelector((state) => state.user);
  const userId = hasToken ? (user?.id ?? null) : null;
  const owner = enabled && (!hasToken || userId) ? currentFeedOwner() : null;
  const client = useQueryClient();
  const gateway = useMemo(
    () => ({
      currentUserId: () =>
        owner && currentFeedOwner() === owner && getToken()
          ? (store.getState().user?.id ?? null)
          : null,
      read: readThemePreferences,
      add: addThemeInterest,
    }),
    [owner],
  );
  const preferences = useQuery({
    ...themePreferencesQuery(userId ?? "", gateway),
    enabled: Boolean(owner && userId),
  });
  const hiddenThemes = useQuery({
    ...hiddenThemesQuery(userId ?? "", {
      currentUserId: gateway.currentUserId,
      read: readHiddenThemes,
    }),
    enabled: Boolean(owner && userId),
  });
  const mutation = useMutation(themeInterestMutation(userId ?? "", client, gateway));
  const [guest, setGuest] = useState<{
    owner: string;
    value: StoredThemePreferences | null;
    hiddenCommunityIds: string[];
  } | null>(null);
  const [displayed, setDisplayed] = useState<{ owner: string; plan: Plan } | null>(null);
  const [prompts, setPrompts] = useState<{ owner: string; positions: number[] } | null>(null);
  const currentPosition = useRef({ owner: "", position: 0, batch: 0 });

  useEffect(() => {
    if (!owner || hasToken) return;
    const read = () =>
      setGuest({
        owner,
        value: readLocalThemePreferences(null),
        hiddenCommunityIds: readGuestContentExclusions().hiddenCommunityIds,
      });
    read();
    window.addEventListener("storage", read);
    window.addEventListener("focus", read);
    window.addEventListener(GUEST_EXCLUSIONS_CHANGED, read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("focus", read);
      window.removeEventListener(GUEST_EXCLUSIONS_CHANGED, read);
    };
  }, [owner, hasToken]);

  const recordPrompt = useCallback(
    (position: number) => {
      if (!owner) return;
      setPrompts((previous) => ({
        owner,
        positions: [
          ...new Set([...(previous?.owner === owner ? previous.positions : []), position]),
        ],
      }));
    },
    [owner],
  );

  useEffect(() => {
    const root = containerRef.current;
    if (!owner || !root || typeof IntersectionObserver === "undefined") return;
    const intersecting = new Map<Element, number>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting)
          intersecting.set(
            entry.target,
            Number(entry.target.getAttribute("data-theme-feed-position")),
          );
        else intersecting.delete(entry.target);
      }
      const position = Math.max(0, ...intersecting.values());
      if (position)
        currentPosition.current = {
          owner,
          position,
          batch: videos[position - 1]?.batchNumber ?? 0,
        };
    });
    for (const element of root.querySelectorAll("[data-theme-feed-position]"))
      observer.observe(element);
    let modalOpen = false;
    const observeModal = () => {
      const open = hasOtherPrompt();
      if (open && !modalOpen)
        recordPrompt(
          currentPosition.current.owner === owner ? currentPosition.current.position : 0,
        );
      modalOpen = open;
    };
    const modals = new MutationObserver(observeModal);
    modals.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "aria-modal", "data-state"],
    });
    observeModal();
    return () => {
      observer.disconnect();
      modals.disconnect();
    };
  }, [owner, videos, recordPrompt]);

  const saved = userId ? preferences.data : guest?.owner === owner ? guest.value : undefined;
  const ready = Boolean(
    owner && (userId ? preferences.isSuccess && hiddenThemes.isSuccess : guest?.owner === owner),
  );
  const hiddenIds = useMemo(
    () =>
      new Set(
        userId
          ? (hiddenThemes.data?.communityIds ?? [])
          : guest?.owner === owner
            ? guest.hiddenCommunityIds
            : [],
      ),
    [userId, hiddenThemes.data, guest, owner],
  );
  const otherPositions = useMemo(
    () => [...carouselPositions, ...(prompts?.owner === owner ? prompts.positions : [])],
    [carouselPositions, prompts, owner],
  );
  const contents = useMemo(
    () =>
      videos.map((video) => ({
        id: video.exposureId,
        communityId: video.kind === "presentation" ? null : video.post.community.id,
        batchNumber: video.batchNumber ?? 0,
      })),
    [videos],
  );
  const planned =
    ready && owner
      ? planContextualThemeQuestion({
          surface: "home",
          contents,
          otherPromptPositions: otherPositions,
          shownThisSession: themeQuestionWasShown(owner) ? 1 : 0,
          hiddenCommunityIds: hiddenIds,
          selectedCommunityIds: new Set(saved?.action === "select" ? saved.communityIds : []),
          deferredCommunityIds: new Set(),
        })
      : null;
  const candidatePlan = displayed?.owner === owner ? displayed.plan : planned;
  const plan =
    ready && candidatePlan && !hiddenIds.has(candidatePlan.communityId) ? candidatePlan : null;
  const isCurrent = useCallback(
    () =>
      Boolean(
        owner &&
          currentFeedOwner() === owner &&
          (userId ? gateway.currentUserId() === userId : !getToken()),
      ),
    [owner, userId, gateway],
  );
  const canShow = useCallback(
    () =>
      Boolean(
        plan &&
          isCurrent() &&
          !hasOtherPrompt() &&
          otherPositions.every((position) => Math.abs(position - plan.contentPosition) >= 5),
      ),
    [plan, isCurrent, otherPositions],
  );
  const claim = useCallback(() => {
    if (!owner || !plan || !canShow() || !claimThemeQuestion(owner)) return false;
    setDisplayed({ owner, plan });
    return true;
  }, [owner, plan, canShow]);
  const accept = useCallback(async () => {
    if (!plan || !owner || !isCurrent()) throw new Error("Context changed");
    if (userId) return mutation.mutateAsync(plan.communityId);
    const value = await addGuestThemeInterest(plan.communityId, () => {
      if (!isCurrent()) throw new Error("Context changed");
    });
    if (isCurrent())
      setGuest({
        owner,
        value,
        hiddenCommunityIds: readGuestContentExclusions().hiddenCommunityIds,
      });
    return value;
  }, [plan, owner, isCurrent, userId, mutation]);
  const canShowPublishTip = useCallback(() => {
    const current = currentPosition.current;
    if (!isCurrent() || current.owner !== owner || current.batch < 3 || hasOtherPrompt())
      return false;
    const positions = plan ? [...otherPositions, plan.contentPosition] : otherPositions;
    if (positions.some((position) => Math.abs(position - current.position) < 5)) return false;
    return true;
  }, [isCurrent, owner, plan, otherPositions]);
  useEffect(() => {
    if (owner) return registerNavigationPromptGuard(canShowPublishTip);
  }, [owner, canShowPublishTip]);
  const video = plan ? videos.find((entry) => entry.exposureId === plan.afterContentId) : null;
  return {
    containerRef,
    question:
      owner && plan && video && video.kind !== "presentation"
        ? {
            key: `${owner}:${plan.afterContentId}`,
            afterContentId: plan.afterContentId,
            communityName: video.post.community.name,
            canShow,
            claim,
            onAccept: accept,
            isCurrent,
          }
        : null,
  };
}
