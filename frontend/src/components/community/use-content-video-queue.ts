"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getApiErrorHttpStatus } from "@/api/errors";
import type { PostContentVideo } from "@/api/generator/types/posts";
import { getPostContentVideos } from "@/api/req/posts";
import { createContentVideoCommunityContinuation } from "./content-video-community-continuation";
import type { ContentVideoSource, ContentVideoSourceEntry } from "./content-video-context";
import {
  feedVideoEntryKey,
  matchesFeedVideoEntry,
  selectFeedVideo,
} from "./content-video-feed-selection";
import {
  appendContentVideoPage,
  type ContentVideoInteractionState,
  contentVideoKey,
  invalidateContentVideoDiscussion,
  updateContentVideoInteractionState,
} from "./content-video-queue-interactions";
import { presentationContentVideo } from "./presentation-content-video";

export { contentVideoKey } from "./content-video-queue-interactions";

const sourceKey = (source: ContentVideoSource | null) =>
  JSON.stringify([
    source?.mode,
    source?.selection,
    source?.authoritative,
    source?.pending,
    source?.revision,
    source?.orderToken,
    source?.hasNextPage,
    source?.entries,
  ]);

const waitForSourceTick = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const finish = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = window.setTimeout(finish, 100);
    signal.addEventListener("abort", finish, { once: true });
  });

export const useContentVideoQueue = (
  initial: ContentVideoSourceEntry,
  source: ContentVideoSource | null,
  watchedVideoKeys: string[] = [],
) => {
  const excluded = useRef(new Set(watchedVideoKeys));
  const watched = useRef(new Set(watchedVideoKeys));
  const sourceRef = useRef(source);
  useEffect(() => {
    sourceRef.current = source;
  }, [source]);
  const [interactionState, setInteractionState] = useState<ContentVideoInteractionState>({
    items: [],
    revision: 0,
    staleInteractions: {},
  });
  const { items, staleInteractions } = interactionState;
  const interactionStateRef = useRef(interactionState);
  useLayoutEffect(() => {
    interactionStateRef.current = interactionState;
  }, [interactionState]);
  const [index, setIndex] = useState(0);
  useLayoutEffect(() => {
    const active = items[index];
    if (active) watched.current.add(contentVideoKey(active));
  }, [items, index]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [expired, setExpired] = useState(false);
  const initialRef = useRef(initial);
  const [ended, setEnded] = useState(false);
  const [revision, setRevision] = useState(0);
  const cursor = useRef({
    entry: initial,
    page: 1,
    nextCursor: undefined as string | undefined,
    done: false,
    seen: new Set<string>(),
    visited: new Set<string>(),
  });
  const busy = useRef(false);
  const continuation = useRef<ReturnType<typeof createContentVideoCommunityContinuation> | null>(
    null,
  );
  const lifecycle = useRef<AbortController | null>(null);

  if (source?.authoritative) {
    const active = items[index];
    const remaining = items.filter(
      (item) =>
        (source.mode === "discussion" &&
          item.post_id !== null &&
          item.post_id === initial.postId) ||
        source.entries.some(
          (entry) =>
            entry.postId === item.post_id &&
            (entry.replyId ?? null) === (item.reply_id ?? null) &&
            entry.mediaUrl === item.media_url &&
            (entry.postId !== null ||
              (item.post_id === null && entry.presentation.profileId === item.profile_id)),
        ),
    );
    if (remaining.length !== items.length) {
      const activeIndex = active
        ? remaining.findIndex((item) => contentVideoKey(item) === contentVideoKey(active))
        : -1;
      setInteractionState((previous) => ({
        ...previous,
        items: remaining,
        revision: previous.revision + 1,
      }));
      setIndex(activeIndex >= 0 ? activeIndex : Math.min(index, Math.max(0, remaining.length - 1)));
      setEnded(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    return () => controller.abort();
  }, []);

  const loadNext = useCallback(async () => {
    const signal = lifecycle.current?.signal;
    if (busy.current || !signal || signal.aborted) return;
    busy.current = true;
    setLoading(true);
    setError(false);
    const state = cursor.current;
    let progressed = false;
    let requestedVideo = false;
    let featured = false;
    const finish = () => {
      setEnded(true);
      setIndex((value) => Math.min(value, Math.max(0, state.seen.size - 1)));
    };
    try {
      const scope = sourceRef.current ?? { mode: "discussion", entries: [] };
      const discussionHighlights = scope.mode === "discussion" && scope.selection === "featured";
      featured =
        scope.selection === "featured" &&
        (scope.mode === "feed" ||
          (discussionHighlights &&
            (state.entry.postId !== initialRef.current.postId || state.done)));
      if (featured && scope.pending) return;
      const entryKey = (entry: ContentVideoSourceEntry) =>
        featured
          ? feedVideoEntryKey(entry)
          : `${entry.postId}:${scope.mode === "profile" ? (entry.replyId ?? "post") : "discussion"}`;
      if (featured && state.page === 1 && state.visited.size === 0) {
        const selected = scope.entries.find((entry) => matchesFeedVideoEntry(entry, state.entry));
        if (selected)
          state.entry = { ...selected, videoId: state.entry.videoId ?? selected.videoId };
        if (selected && scope.authoritative) {
          // Opening a later highlight explicitly passes earlier entries, without
          // inventing playback evidence or a negative-interest signal.
          for (const entry of scope.entries.slice(0, scope.entries.indexOf(selected)))
            scope.onVideoPassed?.(entry.distributionExposureId);
        }
      }
      if (state.done) {
        const position = scope.entries.findIndex((entry) =>
          featured
            ? matchesFeedVideoEntry(entry, state.entry)
            : entry.postId === state.entry.postId &&
              (scope.mode !== "profile" ||
                (entry.replyId ?? null) === (state.entry.replyId ?? null)),
        );
        let next = continuation.current
          ? undefined
          : scope.entries.slice(Math.max(0, position + 1)).find((entry) => {
              if (discussionHighlights && entry.postId === initialRef.current.postId) {
                // These videos already belong to the initial discussion. Passing
                // a duplicate delivery is neutral, never fabricated playback.
                scope.onVideoPassed?.(entry.distributionExposureId);
                return false;
              }
              return !state.visited.has(entryKey(entry));
            });
        if (!next) {
          if (!continuation.current && scope.hasNextPage && scope.onLoadMore) {
            const before = sourceKey(scope);
            const deadline = Date.now() + 15_000;
            let callback = scope.onLoadMore;
            let pending = callback();
            let returnsPromise = Boolean(
              pending && typeof (pending as PromiseLike<unknown>).then === "function",
            );
            while (!signal.aborted) {
              const result = await pending;
              if (signal.aborted) return;
              if (result && typeof result === "object" && "pending" in result && result.pending)
                return;
              // TanStack fetchNextPage resolves an error result unless throwOnError is enabled.
              if (result && typeof result === "object" && "isError" in result && result.isError)
                throw new Error("Source pagination failed");
              if (sourceKey(sourceRef.current) !== before) {
                progressed = true;
                return;
              }
              if (Date.now() >= deadline) throw new Error("Source pagination did not advance");
              await waitForSourceTick(signal);
              if (signal.aborted) return;
              if (sourceKey(sourceRef.current) !== before) {
                progressed = true;
                return;
              }
              // Profile callbacks can return void while a background refetch blocks loading.
              // Their identity changes when that guard clears; retry only then, not on a timer.
              const updatedCallback = sourceRef.current?.onLoadMore;
              if (!returnsPromise && updatedCallback && updatedCallback !== callback) {
                callback = updatedCallback;
                pending = callback();
                returnsPromise = Boolean(
                  pending && typeof (pending as PromiseLike<unknown>).then === "function",
                );
              } else pending = undefined;
            }
            return;
          }
          if (scope.mode === "profile" || (featured && scope.authoritative)) {
            finish();
            return;
          }
          continuation.current ??= createContentVideoCommunityContinuation(
            scope.mode === "feed"
              ? (() => {
                  const last = interactionStateRef.current.items.at(-1);
                  return last?.post_id ? last.community.slug : undefined;
                })()
              : undefined,
            featured,
          );
          const discovered = await continuation.current.next(signal, state.visited);
          if (signal.aborted) return;
          if (!discovered.entry) {
            if (discovered.ended) finish();
            else progressed = true;
            return;
          }
          next = discovered.entry;
        }
        state.entry = next;
        state.page = 1;
        state.nextCursor = undefined;
        state.done = false;
      }
      const requestedRevision = interactionStateRef.current.revision;
      if (
        featured &&
        scope.authoritative &&
        !scope.entries.some((entry) => matchesFeedVideoEntry(entry, state.entry))
      ) {
        state.done = true;
        progressed = true;
        return;
      }
      requestedVideo = true;
      if (state.entry.postId === null) {
        // A history entry is not authority to replay a stale presentation.
        const current = scope.entries.find((entry) => matchesFeedVideoEntry(entry, state.entry));
        if (current?.postId === null && scope.authoritative) {
          const item = presentationContentVideo(current);
          const key = contentVideoKey(item);
          if (!excluded.current.has(key) && !state.seen.has(key)) {
            state.seen.add(key);
            setInteractionState((previous) =>
              appendContentVideoPage(previous, [item], requestedRevision),
            );
          } else scope.onVideoPassed?.(current.distributionExposureId);
        }
        state.done = true;
        state.visited.add(entryKey(state.entry));
        progressed = true;
        return;
      }
      const result = await getPostContentVideos(state.entry.postId, {
        limit: 20,
        ...(!state.nextCursor && scope.orderToken && scope.entries[0]?.postId === state.entry.postId
          ? { orderToken: scope.orderToken }
          : {}),
        ...(state.nextCursor
          ? { cursor: state.nextCursor }
          : state.entry.replyId
            ? { focusReplyId: state.entry.replyId }
            : {}),
      });
      if (signal.aborted) return;
      // Missing cursor is a contract error, not permission to restart offset pagination.
      if (
        featured &&
        sourceRef.current?.authoritative &&
        !sourceRef.current.entries.some((entry) => matchesFeedVideoEntry(entry, state.entry))
      ) {
        state.done = true;
        progressed = true;
        return;
      }
      if (
        result.next_cursor !== null &&
        (typeof result.next_cursor !== "string" ||
          !result.next_cursor ||
          result.next_cursor === state.nextCursor)
      )
        throw new Error("Invalid video continuation");
      const candidates = featured
        ? selectFeedVideo(result.data, state.entry)
        : scope?.mode === "profile"
          ? result.data.filter((item) => (item.reply_id ?? null) === (state.entry.replyId ?? null))
          : result.data;
      if (featured && state.visited.size === 0 && candidates.length === 0)
        throw new Error("Requested video unavailable");
      if (featured && scope.authoritative && candidates.length === 0)
        scope.onVideoPassed?.(state.entry.distributionExposureId);
      // Post media fit in page one; prioritize the clicked media only for the initial entry.
      const focusedMediaIndex =
        state.page === 1 &&
        state.visited.size === 0 &&
        (state.entry.videoId || state.entry.mediaUrl)
          ? candidates.findIndex((item) =>
              state.entry.videoId
                ? item.id === state.entry.videoId
                : item.media_url === state.entry.mediaUrl,
            )
          : -1;
      if (
        state.page === 1 &&
        state.visited.size === 0 &&
        state.entry.videoId &&
        focusedMediaIndex < 0
      )
        throw new Error("Requested video unavailable");
      const orderedCandidates =
        focusedMediaIndex > 0
          ? [
              candidates[focusedMediaIndex],
              ...candidates.slice(0, focusedMediaIndex),
              ...candidates.slice(focusedMediaIndex + 1),
            ]
          : candidates;
      const added = orderedCandidates.filter((item) => {
        const key = contentVideoKey(item);
        if (excluded.current.has(key)) return false;
        if (state.seen.has(key)) return false;
        state.seen.add(key);
        return true;
      });
      if (featured && scope.authoritative && candidates.length > 0 && added.length === 0)
        scope.onVideoPassed?.(state.entry.distributionExposureId);
      state.page += 1;
      state.nextCursor = result.next_cursor ?? undefined;
      state.done = featured || result.next_cursor === null;
      if (state.done) {
        state.visited.add(entryKey(state.entry));
        if (featured) state.visited.add(`${state.entry.postId}:discussion`);
      }
      setInteractionState((previous) => appendContentVideoPage(previous, added, requestedRevision));
      progressed = true;
    } catch (cause) {
      if (!signal.aborted) {
        if (
          requestedVideo &&
          (continuation.current || (featured && state.visited.size > 0)) &&
          [403, 404].includes(getApiErrorHttpStatus(cause) ?? 0)
        ) {
          if (featured && sourceRef.current?.authoritative)
            sourceRef.current.onVideoPassed?.(state.entry.distributionExposureId);
          state.visited.add(`${state.entry.postId}:discussion`);
          if (featured) state.visited.add(feedVideoEntryKey(state.entry));
          state.done = true;
          progressed = true;
          return;
        }
        setError(true);
        if (getApiErrorHttpStatus(cause) === 410) setExpired(true);
      }
    } finally {
      busy.current = false;
      if (!signal.aborted) {
        setLoading(false);
        // Wake the consumer after releasing the lock, even if source updates arrived mid-request.
        if (progressed) setRevision((value) => value + 1);
      }
    }
  }, []);

  useEffect(() => {
    void revision;
    void source?.entries.length;
    void source?.revision;
    void source?.hasNextPage;
    void source?.pending;
    if (error || ended || items.length > index + 1) return;
    const timer = window.setTimeout(() => {
      void loadNext();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    ended,
    error,
    index,
    items.length,
    loadNext,
    revision,
    source?.entries.length,
    source?.revision,
    source?.hasNextPage,
    source?.pending,
  ]);

  return {
    getWatchedVideoKeys: (currentKey: string) =>
      Array.from(watched.current).filter((key) => key !== currentKey),
    items,
    staleInteractions,
    invalidateDiscussion: (postId: string) =>
      setInteractionState((previous) => invalidateContentVideoDiscussion(previous, postId)),
    index,
    loading,
    error,
    expired,
    ended,
    select: (target: number) => {
      if (!Number.isFinite(target)) return;
      if (target !== index)
        sourceRef.current?.onVideoPassed?.(items[index]?.distribution_exposure_id);
      setIndex(
        Math.max(0, Math.min(Math.trunc(target), Math.max(0, items.length - (ended ? 1 : 0)))),
      );
    },
    next: () => {
      sourceRef.current?.onVideoPassed?.(items[index]?.distribution_exposure_id);
      setIndex((value) => Math.min(value + 1, Math.max(0, items.length - (ended ? 1 : 0))));
    },
    previous: () => setIndex((value) => Math.max(0, value - 1)),
    retry: () => {
      if (!expired) return loadNext();
      // Only an explicit user action may replace an expired snapshot, never append to it.
      cursor.current = {
        entry: initialRef.current,
        page: 1,
        nextCursor: undefined,
        done: false,
        seen: new Set<string>(),
        visited: new Set<string>(),
      };
      continuation.current = null;
      setInteractionState((previous) => ({
        items: [],
        revision: previous.revision + 1,
        staleInteractions: {},
      }));
      setIndex(0);
      setEnded(false);
      setExpired(false);
      setError(false);
      setRevision((value) => value + 1);
    },
    updateItem: (key: string, patch: Partial<PostContentVideo>, revalidatedRevision?: number) =>
      setInteractionState((previous) =>
        updateContentVideoInteractionState(previous, key, patch, revalidatedRevision),
      ),
  };
};
