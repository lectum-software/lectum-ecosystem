"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import keys from "@/api/cache/keys";
import type {
  CommunityFeedQuery,
  CommunityListQuery,
  CommunityMembershipResponse,
  CommunityPost,
  CommunityPostMediaUploadResponse,
  CommunityPostsQuery,
  CommunitySuggestion,
  CommunityTopMentorsQuery,
  CreateCommunityPostPayload,
  SuggestCommunityPayload,
} from "@/api/generator/types/community";
import * as api from "@/api/req/community";
import { ensurePublicationFollowing } from "@/components/community/follow-before-publish";
import { useMeasurementScope } from "@/components/privacy/measurement-boundary";
import { useAppSelector } from "@/hooks/redux";
import { nextListPage } from "@/utils/infinite-list";
import {
  type MediaPreparationPurpose,
  type MediaUploadProgress,
  prepareUpload,
  requireMediaPreparationFileKind,
  resolveCommunityPostPreparationPurpose,
} from "@/utils/media-preparation";
import { COMMUNITY_IMAGE_SELECTION_LIMIT_BYTES } from "@/utils/media-upload-error";
import {
  assertMediaUploadFinalSize,
  assertMediaUploadSourceSize,
} from "@/utils/media-upload-limits";

const invalidateDirectoryPsychologistQueries = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({
    predicate: (query) => query.queryKey[0] === "directory_psychologist",
  });
};

export const useCommunities = (query: CommunityListQuery = {}, enabled = true) => {
  return useQuery({
    queryKey: keys.community.list(query),
    queryFn: () => api.getCommunities(query),
    enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useFeedCommunityOptions = () =>
  useQuery({
    queryKey: keys.community.feedOptions(),
    queryFn: async () => {
      const first = await api.getCommunities({ limit: 50, page: 1 });
      const communities = [...first.data];
      for (let page = 2; page <= first.pages; page += 1) {
        const next = await api.getCommunities({ limit: 50, page });
        communities.push(...next.data);
      }
      return [...new Map(communities.map((community) => [community.id, community])).values()];
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

export const useCommunityRecommendationCandidates = (viewerId: string, enabled: boolean) => {
  return useQuery({
    queryKey: [...keys.community.root(), "recommendations", viewerId],
    queryFn: () => api.getCommunities({ limit: 50, page: 1 }),
    enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useInfiniteCommunities = (query: Omit<CommunityListQuery, "page"> = {}) =>
  useInfiniteQuery({
    queryKey: keys.community.list({ ...query, mode: "infinite" }),
    queryFn: ({ pageParam }) => api.getCommunities({ ...query, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextListPage,
    refetchOnWindowFocus: false,
    retry: false,
  });

export const useCommunityFeedPosts = (query: CommunityFeedQuery = {}, enabled = true) => {
  const measurementScope = useMeasurementScope();
  return useQuery({
    queryKey: keys.community.feed({ ...query, measurementScope }),
    queryFn: () => api.getCommunityFeedPosts(query, measurementScope),
    enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useInfiniteCommunityFeedPosts = (
  query: CommunityFeedQuery = {},
  enabled = true,
  themeCommunityIds?: readonly string[],
) => {
  const user = useAppSelector((state) => state.user);
  const measurementScope = useMeasurementScope();
  return useInfiniteQuery({
    queryKey: keys.community.feed({
      ...query,
      mode: "infinite",
      themeCommunityIds,
      measurementScope,
      viewer: user?.id ?? null,
      role: user?.role ?? null,
    }),
    queryFn: ({ pageParam }) =>
      api.getCommunityFeedPosts(
        { ...query, page: pageParam as number },
        measurementScope,
        themeCommunityIds,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.pages ? lastPage.page + 1 : undefined,
    enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useCommunityTopMentors = (
  query: CommunityTopMentorsQuery = {},
  enabled = true,
  staleTime = 0,
) => {
  return useQuery({
    queryKey: keys.community.topMentors(query),
    staleTime,
    queryFn: () => api.getCommunityTopMentors(query),
    enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useCommunityDetail = (slug: string, enabled = true) => {
  return useQuery({
    queryKey: keys.community.detail(slug),
    queryFn: () => api.getCommunityDetail(slug),
    enabled: Boolean(slug) && enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useFollowCommunity = (callbacks?: {
  onSuccess?: (data: CommunityMembershipResponse) => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slug: string) => api.followCommunity(slug),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: keys.community.root() });
      queryClient.invalidateQueries({ queryKey: keys.posts.root() });
      queryClient.invalidateQueries({ queryKey: keys.community.detail(data.community.slug) });
      callbacks?.onSuccess?.(data);
    },
    onError: callbacks?.onError,
  });
};

export const useUnfollowCommunity = (callbacks?: {
  onSuccess?: (data: CommunityMembershipResponse) => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slug: string) => api.unfollowCommunity(slug),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: keys.community.root() });
      queryClient.invalidateQueries({ queryKey: keys.posts.root() });
      queryClient.invalidateQueries({ queryKey: keys.community.detail(data.community.slug) });
      callbacks?.onSuccess?.(data);
    },
    onError: callbacks?.onError,
  });
};

export const useSuggestCommunity = (callbacks?: {
  onSuccess?: (data: CommunitySuggestion) => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: SuggestCommunityPayload) => api.suggestCommunity(body),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: keys.community.root() });
      callbacks?.onSuccess?.(data);
    },
    onError: callbacks?.onError,
  });
};

export const useCommunityPosts = (
  slug: string,
  query: CommunityPostsQuery = {},
  enabled = true,
) => {
  const measurementScope = useMeasurementScope();
  return useQuery({
    queryKey: keys.community.posts(slug, { ...query, measurementScope }),
    queryFn: () => api.getCommunityPosts(slug, query, measurementScope),
    enabled: Boolean(slug) && enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useInfiniteCommunityPosts = (
  slug: string,
  query: CommunityPostsQuery = {},
  enabled = true,
) => {
  const measurementScope = useMeasurementScope();
  return useInfiniteQuery({
    queryKey: keys.community.posts(slug, { ...query, mode: "infinite", measurementScope }),
    queryFn: ({ pageParam }) =>
      api.getCommunityPosts(slug, { ...query, page: pageParam as number }, measurementScope),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.pages ? lastPage.page + 1 : undefined,
    enabled: Boolean(slug) && enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useCreateCommunityPost = (callbacks?: {
  onSuccess?: (data: CommunityPost) => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ slug, body }: { slug: string; body: CreateCommunityPostPayload }) => {
      await ensurePublicationFollowing(slug);
      return api.createCommunityPost(slug, body);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: keys.community.root() });
      invalidateDirectoryPsychologistQueries(queryClient);
      callbacks?.onSuccess?.(data);
    },
    onError: callbacks?.onError,
  });
};

export const useUploadCommunityPostMedia = (callbacks?: {
  onError?: (error: unknown) => void;
  onSuccess?: (data: CommunityPostMediaUploadResponse) => void;
}) => {
  return useMutation({
    mutationFn: async ({
      file,
      onProgress,
      purpose,
      signal,
      slug,
    }: {
      file: File;
      onProgress?: (progress: MediaUploadProgress) => void;
      purpose?: Extract<
        MediaPreparationPurpose,
        "community-post-image" | "community-post-video" | "generated-video-thumbnail"
      >;
      signal?: AbortSignal;
      slug: string;
    }) => {
      const resolvedPurpose = purpose ?? resolveCommunityPostPreparationPurpose(file);
      const kind = requireMediaPreparationFileKind(file, resolvedPurpose);
      if (kind === "image") {
        assertMediaUploadSourceSize(file, kind, COMMUNITY_IMAGE_SELECTION_LIMIT_BYTES);
      }
      const prepared = await prepareUpload({
        file,
        onProgress: (progress) => onProgress?.({ ...progress, phase: "preparing" }),
        purpose: resolvedPurpose,
        signal,
      });
      try {
        if (prepared.kind === "image") {
          assertMediaUploadFinalSize(
            prepared.file,
            prepared.kind,
            COMMUNITY_IMAGE_SELECTION_LIMIT_BYTES,
          );
        }
        return await api.uploadCommunityPostMedia(
          slug,
          prepared.file,
          (percentage) => onProgress?.({ percentage, phase: "uploading", stage: "uploading" }),
          signal,
        );
      } finally {
        await prepared.cleanup?.();
      }
    },
    onError: callbacks?.onError,
    onSuccess: callbacks?.onSuccess,
  });
};
