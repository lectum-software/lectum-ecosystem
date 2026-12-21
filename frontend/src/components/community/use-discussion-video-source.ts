"use client";

import { markDistributionObservationFinished } from "@/components/analytics/distribution-observation-events";
import { useContentExclusions } from "@/components/content-preferences/use-content-exclusions";
import type { ContentVideoSource, ContentVideoSourceEntry } from "./content-video-context";
import { feedVideoEntries } from "./content-video-feed-selection";
import { useAdaptiveCommunityFeed } from "./use-adaptive-community-feed";

export function useDiscussionVideoSource(
  initial: ContentVideoSourceEntry,
  source: ContentVideoSource | null,
): ContentVideoSource | null {
  const discussion = !source || source.mode === "discussion";
  const communitySlug =
    initial.communitySlug ??
    source?.entries.find((entry) => entry.postId === initial.postId)?.communitySlug ??
    source?.entries[0]?.communitySlug;
  const exclusions = useContentExclusions(discussion);
  const adaptive = useAdaptiveCommunityFeed(discussion, communitySlug, exclusions);
  if (!discussion || (!adaptive.active && !adaptive.probing)) return source;
  const resumedOutsidePost =
    source?.mode === "discussion" &&
    source.entries[0]?.postId &&
    source.entries[0].postId !== initial.postId;
  return {
    ...source,
    mode: resumedOutsidePost ? "feed" : "discussion",
    orderToken: resumedOutsidePost ? undefined : source?.orderToken,
    selection: "featured",
    authoritative: true,
    pending: adaptive.probing,
    revision: adaptive.revision,
    entries: [
      ...(resumedOutsidePost ? [] : [initial]),
      ...feedVideoEntries(adaptive.videos.map((video) => video.post)),
    ],
    hasNextPage: adaptive.probing || adaptive.hasNext,
    onLoadMore: adaptive.loadMore,
    onVideoPassed: markDistributionObservationFinished,
  };
}
