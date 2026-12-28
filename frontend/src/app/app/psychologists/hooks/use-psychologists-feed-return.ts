"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";
import {
  getCurrentInternalHref,
  readPsychologistsFeedReturnSnapshot,
  rememberPsychologistsFeedReturnPosition,
  resolvePsychologistsFeedReturnIndex,
  shouldRestorePsychologistsFeedReturnSnapshot,
} from "@/utils/psychologists-feed-return-memory";
import { getPsychologistsFeedSlideCount } from "../modules/feed-loop";
import { restorePsychologistsFeedScrollInstantly } from "../modules/feed-restore-scroll";

export function usePsychologistsFeedReturn({
  userId,
  psychologists,
  activeIndex,
  cycleCount,
  canLoop,
  containerRef,
  pooled,
  setIndex,
  hasNextPage,
  fetching,
  fetchNextPage,
  suspended,
}: {
  userId: string | null;
  psychologists: readonly { id: string }[];
  activeIndex: number;
  cycleCount: number;
  canLoop: boolean;
  containerRef: RefObject<HTMLDivElement | null>;
  pooled: boolean;
  setIndex: (index: number) => void;
  hasNextPage: boolean;
  fetching: boolean;
  fetchNextPage: () => Promise<unknown>;
  suspended: boolean;
}) {
  const restored = useRef(false);
  const owner = useRef(userId);
  const requestedPage = useRef<readonly { id: string }[] | null>(null);
  useLayoutEffect(() => {
    if (suspended || psychologists.length === 0) return;
    if (owner.current !== userId) {
      owner.current = userId;
      restored.current = false;
    }
    if (!restored.current) {
      const snapshot = readPsychologistsFeedReturnSnapshot(userId);
      if (snapshot && shouldRestorePsychologistsFeedReturnSnapshot(snapshot)) {
        const index = resolvePsychologistsFeedReturnIndex(
          snapshot,
          psychologists.map((item) => item.id),
          getPsychologistsFeedSlideCount(psychologists.length, cycleCount, canLoop),
        );
        if (index === null && hasNextPage) {
          if (!fetching && requestedPage.current !== psychologists) {
            requestedPage.current = psychologists;
            void fetchNextPage().catch(() => undefined);
          }
          return;
        }
        restored.current = true;
        const target = index ?? 0;
        setIndex(target);
        if (!pooled && containerRef.current)
          return restorePsychologistsFeedScrollInstantly(
            containerRef.current,
            target,
            snapshot.scrollTop,
          );
        if (target !== activeIndex) return;
      } else {
        restored.current = true;
        if (activeIndex !== 0) {
          setIndex(0);
          return;
        }
      }
    }
    const item = psychologists[activeIndex % psychologists.length];
    if (!item) return;
    // Save while the source route is still mounted, not in cleanup after its URL has changed.
    rememberPsychologistsFeedReturnPosition({
      userId,
      activeIndex,
      feedLoopCycleCount: cycleCount,
      psychologistId: item.id,
      scrollTop: containerRef.current?.scrollTop ?? 0,
      sourceHref: getCurrentInternalHref(),
    });
  }, [
    userId,
    activeIndex,
    canLoop,
    containerRef,
    cycleCount,
    fetchNextPage,
    fetching,
    hasNextPage,
    pooled,
    psychologists,
    setIndex,
    suspended,
  ]);
}
