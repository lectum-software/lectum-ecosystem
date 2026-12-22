"use client";

import { createContext, type ReactNode, useContext } from "react";
import { TranscriptScope } from "@/components/video-captions/transcript";
import type { PresentationVideoSourceEntry } from "./presentation-content-video";

export type PostContentVideoSourceEntry = {
  distributionExposureId?: string;
  postId: string;
  communitySlug?: string;
  videoId?: string;
  replyId?: string | null;
  mediaUrl?: string | null;
};
export type ContentVideoSourceEntry = PostContentVideoSourceEntry | PresentationVideoSourceEntry;
export type ContentVideoRequest = {
  initial: ContentVideoSourceEntry;
  initialTime?: number;
  watchedVideoKeys?: string[];
};
export const ContentVideoLaunchContext = createContext<
  ((request: ContentVideoRequest) => void) | null
>(null);
export const useContentVideoLauncher = () => useContext(ContentVideoLaunchContext);
export const ContentVideoOpenContext = createContext(false);
export type ContentVideoSource = {
  orderToken?: string;
  entries: ContentVideoSourceEntry[];
  mode: "discussion" | "feed" | "profile";
  // In discussion mode, finish the initial post before selecting subsequent highlights.
  selection?: "featured";
  authoritative?: boolean;
  pending?: boolean;
  revision?: number;
  hasNextPage?: boolean;
  onLoadMore?: () => unknown;
  onVideoPassed?: (exposureId?: string) => void;
};

const SourceContext = createContext<ContentVideoSource | null>(null);
const PostContext = createContext<{
  postId: string;
  hideInlineContact?: boolean;
  disabled?: boolean;
} | null>(null);

export const ContentVideoScope = ({
  children,
  ...source
}: ContentVideoSource & { children: ReactNode }) => (
  <SourceContext.Provider value={source}>{children}</SourceContext.Provider>
);

export const ContentVideoPost = ({
  children,
  allowTranscript = false,
  ...post
}: {
  children: ReactNode;
  allowTranscript?: boolean;
  postId: string;
  hideInlineContact?: boolean;
  disabled?: boolean;
}) => (
  <PostContext.Provider value={post}>
    <TranscriptScope enabled={allowTranscript}>{children}</TranscriptScope>
  </PostContext.Provider>
);

export const useContentVideoSource = () => useContext(SourceContext);
export const useContentVideoPost = () => useContext(PostContext);
