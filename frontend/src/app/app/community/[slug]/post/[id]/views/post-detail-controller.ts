"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useCreatePostReply,
  useDeleteReply,
  usePostDetail,
  usePostReplies,
  usePostRepliesPages,
  useReportPost,
  useReportReply,
  useSavePost,
  useUploadPostReplyMedia,
  useVotePost,
} from "@/api/callers/posts";
import { useDiscussionOrder } from "@/api/callers/posts/use-discussion-order";
import type { PostReply } from "@/api/generator/types/posts";
import { prepareDistributionVideoAction } from "@/components/analytics/distribution-video-action-binding";
import { useMeasuredPostVideo } from "@/components/analytics/use-measured-post-video";
import { useProgressiveConversion } from "@/components/conversion/progressive-conversion-provider";
import { useAppSelector } from "@/hooks/redux";
import type { CommunityVideoUploadOperation } from "@/hooks/use-community-video-upload";
import { useLectumShareDialog } from "@/hooks/use-lectum-share-dialog";
import { useReplyTreeReturnSnapshot } from "@/hooks/use-reply-tree-return";
import { getCommunityAuthorDisplayName } from "@/utils/community-display";
import {
  createLectumShareLinkTarget,
  createLectumSharePostMediaTarget,
  createLectumShareVideoTarget,
  findPostReplyInTree,
} from "@/utils/lectum-share-target";
import {
  normalizePublicCommunityFocusReplyId,
  publicCommunityFocusedReplyThreadHref,
  publicCommunityPostFocusedReplyHref,
} from "@/utils/public-routes";
import { findFocusedReplyContinuation } from "@/utils/reply-focus-navigation";
import { submitReplyWithOptionalMedia } from "../modules/reply-submit";
import {
  confirmDiscardReplyDraft,
  createReplyPageRange,
  EMPTY_REPLY_TARGETS,
  FOCUSED_REPLY_COMPOSER_VIEWPORT_FOLLOW_MS,
  findReplyInTree,
  MAX_REPLY_TREE_DEPTH,
  mergeUniqueReplies,
  POST_REPLY_COMPOSER_INPUT_SELECTOR,
  REPLIES_LIMIT,
  type ReplyTarget,
  type ReplyTargetMap,
  type ReportTarget,
  resolvePostError,
  resolveReplyError,
  resolveReplyPublishError,
  useIsPostDetailMobile,
  useReplyFocusHighlight,
  useReplyMediaPermission,
} from "../modules/reply-support";
import type { ReplyComposerForm } from "../use-form";

export const usePostDetailController = ({
  initialFocusReplyId = null,
  postId: explicitPostId,
  embedded = false,
  onOpenThread,
}: {
  initialFocusReplyId?: string | null;
  postId?: string;
  embedded?: boolean;
  onOpenThread?: (replyId: string) => void;
} = {}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams<{ id: string }>();
  const postId = explicitPostId ?? (typeof params.id === "string" ? params.id : "");
  const focusReplyIdFromUrl =
    (!embedded && searchParams.get("focusReplyId")?.trim()) || initialFocusReplyId?.trim() || null;
  const mobileViewport = useIsPostDetailMobile();
  const isMobile = embedded || mobileViewport;
  const currentUser = useAppSelector((state) => state.user);
  const currentUserId = currentUser?.id ?? null;
  const { snapshot: routeTreeReturn } = useReplyTreeReturnSnapshot(currentUserId);
  const treeReturn = embedded ? null : routeTreeReturn;
  const conversion = useProgressiveConversion();
  const [loadedReplyPages, setLoadedReplyPages] = useState(() => createReplyPageRange(1));
  const [activeFocusReplyId, setActiveFocusReplyId] = useState<string | null>(focusReplyIdFromUrl);
  const [composerFocusReplyId, setComposerFocusReplyId] = useState<string | null>(null);
  const [composerFocusRequestKey, setComposerFocusRequestKey] = useState(0);
  const [focusLookupReplyId, setFocusLookupReplyId] = useState<string | null>(focusReplyIdFromUrl);
  const [mobileReplyTarget, setMobileReplyTarget] = useState<ReplyTarget>(null);
  const [desktopReplyTargets, setDesktopReplyTargets] = useState<ReplyTargetMap>({});
  const [replyError, setReplyError] = useState<string | null>(null);
  const [deleteReplyError, setDeleteReplyError] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const composerRef = useRef<HTMLElement | null>(null);
  const inlineReplyFormRef = useRef<HTMLElement | null>(null);
  const inlineReplyHasDraftRef = useRef(false);
  const loadMoreRepliesRef = useRef<HTMLDivElement | null>(null);
  const mediaPermission = useReplyMediaPermission();
  const postQuery = usePostDetail(postId);
  const featuredReplyId = embedded
    ? undefined
    : normalizePublicCommunityFocusReplyId(searchParams.get("featuredReplyId") ?? undefined);
  const discussionOrder = useDiscussionOrder(
    postId,
    featuredReplyId,
    !embedded && Boolean(postQuery.data),
  );
  const orderToken = embedded ? undefined : discussionOrder.data?.order_token;
  const orderReady = embedded || discussionOrder.isSuccess;
  const replyPageQueries = usePostRepliesPages(
    postId,
    loadedReplyPages.map((page) => ({
      page,
      limit: REPLIES_LIMIT,
      ...(orderToken ? { orderToken } : {}),
    })),
    Boolean(postQuery.data) && orderReady,
  );
  const focusReplyLookupQuery = usePostReplies(
    postId,
    {
      focusReplyId: focusLookupReplyId ?? undefined,
      page: 1,
      limit: REPLIES_LIMIT,
      ...(orderToken ? { orderToken } : {}),
    },
    Boolean(postQuery.data && focusLookupReplyId) && orderReady,
  );
  const voteMutation = useVotePost(postId);
  const saveMutation = useSavePost(postId);
  const { shareLectumTarget } = useLectumShareDialog({
    onShared: (target) => {
      setShareFeedback(target.replyId ?? "post");
      window.setTimeout(() => setShareFeedback(null), 2400);
    },
  });
  const createReplyMutation = useCreatePostReply({
    onSuccess: () => setReplyError(null),
    onError: (error) => setReplyError(resolveReplyPublishError(error)),
  });
  const uploadReplyMediaMutation = useUploadPostReplyMedia();
  const reportMutation = useReportPost({
    onSuccess: () => {
      setReportError(null);
      setReportTarget(null);
    },
    onError: (error) => setReportError(resolveReplyError(error)),
  });
  const reportReplyMutation = useReportReply({
    onSuccess: () => {
      setReportError(null);
      setReportTarget(null);
    },
    onError: (error) => setReportError(resolveReplyError(error)),
  });
  const deleteReplyMutation = useDeleteReply({
    onSuccess: () => setDeleteReplyError(null),
    onError: (error) => setDeleteReplyError(resolveReplyError(error)),
  });
  const post = useMeasuredPostVideo(postQuery.data?.post);
  const replies = useMemo(
    () => mergeUniqueReplies(replyPageQueries.map((query) => query.data?.data)),
    [replyPageQueries],
  );
  const totalReplyPages = Math.max(
    0,
    focusReplyLookupQuery.data?.pages ?? 0,
    ...replyPageQueries.map((query) => query.data?.pages ?? 0),
  );
  const highestLoadedReplyPage = loadedReplyPages[loadedReplyPages.length - 1] ?? 1;
  const isRepliesFetching =
    discussionOrder.isFetching ||
    focusReplyLookupQuery.isFetching ||
    replyPageQueries.some((query) => query.isFetching);
  const isInitialRepliesLoading =
    replies.length === 0 &&
    !discussionOrder.isError &&
    ((!embedded && discussionOrder.isPending) ||
      replyPageQueries.some((query) => query.isLoading || query.isPending));
  const hasMoreReplies = totalReplyPages > 0 && highestLoadedReplyPage < totalReplyPages;
  const canLoadMoreReplies = hasMoreReplies && !isRepliesFetching;
  const isLoadingMoreReplies = replies.length > 0 && isRepliesFetching;
  const repliesQueryError =
    discussionOrder.error ?? replyPageQueries.find((query) => query.isError)?.error;
  const postError = postQuery.isError ? resolvePostError(postQuery.error) : null;
  const repliesError = repliesQueryError ? resolvePostError(repliesQueryError) : null;
  const hasDesktopReplyTargets = !isMobile && Object.keys(desktopReplyTargets).length > 0;
  const activeMobileReplyTarget = isMobile ? mobileReplyTarget : null;
  const visibleInlineReplyTargets = isMobile ? EMPTY_REPLY_TARGETS : desktopReplyTargets;
  const resetReplyFocusHighlight = useReplyFocusHighlight(
    embedded ? null : activeFocusReplyId,
    isRepliesFetching ||
      Boolean(focusLookupReplyId) ||
      Boolean(treeReturn && activeFocusReplyId === focusReplyIdFromUrl),
  );
  const resetReplyComposerFocusHighlight = useReplyFocusHighlight(
    embedded ? null : composerFocusReplyId,
    false,
    {
      focusKey: composerFocusRequestKey,
      scrollMode: "composer-start",
      viewportFollowMs: FOCUSED_REPLY_COMPOSER_VIEWPORT_FOLLOW_MS,
    },
  );

  useEffect(() => {
    if (!postId) return;

    const syncTimer = window.setTimeout(() => {
      resetReplyFocusHighlight();
      setLoadedReplyPages(createReplyPageRange(treeReturn?.pageCount ?? 1));
      setFocusLookupReplyId(focusReplyIdFromUrl);
      setActiveFocusReplyId(focusReplyIdFromUrl);
      setComposerFocusReplyId(null);
    }, 0);

    return () => window.clearTimeout(syncTimer);
  }, [focusReplyIdFromUrl, postId, resetReplyFocusHighlight, treeReturn]);

  useEffect(() => {
    if (!focusLookupReplyId || !focusReplyLookupQuery.data?.page) return;

    const continuationRoot =
      embedded || focusLookupReplyId === focusReplyIdFromUrl
        ? findFocusedReplyContinuation(
            focusReplyLookupQuery.data.data,
            focusLookupReplyId,
            MAX_REPLY_TREE_DEPTH,
          )
        : null;
    if (continuationRoot && post && !embedded) {
      router.replace(
        publicCommunityFocusedReplyThreadHref(
          post.community.slug,
          post.id,
          continuationRoot,
          focusLookupReplyId,
        ),
        { scroll: false },
      );
      return;
    }

    const focusPage = focusReplyLookupQuery.data.page;
    const syncTimer = window.setTimeout(() => {
      if (embedded && continuationRoot) onOpenThread?.(continuationRoot);
      setLoadedReplyPages((currentPages) => {
        if (focusPage <= (currentPages[currentPages.length - 1] ?? 1)) {
          return currentPages;
        }

        return createReplyPageRange(focusPage);
      });
      setFocusLookupReplyId(null);
    }, 0);

    return () => window.clearTimeout(syncTimer);
  }, [
    embedded,
    focusLookupReplyId,
    focusReplyIdFromUrl,
    focusReplyLookupQuery.data,
    onOpenThread,
    post,
    router,
  ]);

  const requestNextRepliesPage = useCallback(() => {
    setLoadedReplyPages((currentPages) => {
      const currentLastPage = currentPages[currentPages.length - 1] ?? 1;
      if (totalReplyPages > 0 && currentLastPage >= totalReplyPages) return currentPages;

      const nextPage = currentLastPage + 1;
      if (currentPages.includes(nextPage)) return currentPages;

      return [...currentPages, nextPage];
    });
  }, [totalReplyPages]);

  useEffect(() => {
    const target = loadMoreRepliesRef.current;
    if (!target || !canLoadMoreReplies) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;

        requestNextRepliesPage();
      },
      {
        rootMargin: "360px 0px 520px",
        threshold: 0.01,
      },
    );

    observer.observe(target);

    return () => observer.disconnect();
  }, [canLoadMoreReplies, requestNextRepliesPage]);

  const sharePost = async () => {
    if (!post || typeof window === "undefined") return;

    await shareLectumTarget(
      createLectumSharePostMediaTarget(post) ?? createLectumShareLinkTarget(post),
    );
  };

  const shareReply = async (reply: PostReply) => {
    if (!post || typeof window === "undefined") return;

    const parentReply = findPostReplyInTree(replies, reply.parent_reply_id);
    const videoTarget = createLectumShareVideoTarget(post, reply, {
      parentContent: parentReply?.content ?? null,
    });

    if (videoTarget) {
      await shareLectumTarget(videoTarget);
      return;
    }

    await shareLectumTarget(
      createLectumShareLinkTarget(post, {
        relativeUrl: publicCommunityPostFocusedReplyHref(post.community.slug, post.id, reply.id),
        replyId: reply.id,
        text: reply.content,
        title: "Resposta na Lectum",
      }),
    );
  };

  const setInlineReplyDraftState = useCallback((hasDraft: boolean) => {
    inlineReplyHasDraftRef.current = hasDraft;
  }, []);

  const closeDesktopReplyTarget = useCallback(() => {
    inlineReplyHasDraftRef.current = false;
    setReplyError(null);
    setDesktopReplyTargets({});
  }, []);

  const requestCloseDesktopReplyTarget = useCallback(() => {
    if (isMobile || Object.keys(desktopReplyTargets).length === 0) return true;
    if (inlineReplyHasDraftRef.current && !confirmDiscardReplyDraft()) return false;

    closeDesktopReplyTarget();
    return true;
  }, [closeDesktopReplyTarget, desktopReplyTargets, isMobile]);

  const focusComposerTextarea = useCallback(
    ({ scrollDesktop = false }: { scrollDesktop?: boolean } = {}) => {
      const composerNode = composerRef.current;
      const inputNode = composerNode?.querySelector<HTMLElement>(
        POST_REPLY_COMPOSER_INPUT_SELECTOR,
      );

      if (!isMobile && scrollDesktop) {
        composerNode?.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      inputNode?.focus({ preventScroll: true });

      return Boolean(inputNode);
    },
    [isMobile],
  );

  const focusMainComposer = useCallback(() => {
    setReplyError(null);
    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_comentar", {
        intent: {
          payload: {
            postId,
          },
          type: "comment_post",
        },
      });
      return;
    }

    setMobileReplyTarget(null);
    focusComposerTextarea({ scrollDesktop: true });

    window.setTimeout(() => {
      focusComposerTextarea({ scrollDesktop: true });
    }, 0);
  }, [conversion, focusComposerTextarea, postId]);

  const requestReplyComposerFocus = useCallback(
    (replyId: string) => {
      resetReplyComposerFocusHighlight();
      setComposerFocusReplyId(replyId);
      setComposerFocusRequestKey((currentKey) => currentKey + 1);
    },
    [resetReplyComposerFocusHighlight],
  );

  const handleReplyTarget = useCallback(
    (reply: PostReply) => {
      setReplyError(null);
      if (!conversion.isAuthenticated) {
        conversion.requestConversion("trigger_comentar", {
          intent: {
            payload: {
              postId,
              replyId: reply.id,
            },
            type: "reply_comment",
          },
        });
        return;
      }

      const target = { id: reply.id, name: getCommunityAuthorDisplayName(reply.author) };

      if (isMobile) {
        requestReplyComposerFocus(reply.id);
        setMobileReplyTarget(target);
        focusComposerTextarea();

        window.setTimeout(() => {
          focusComposerTextarea();
        }, 0);

        return;
      }

      if (desktopReplyTargets[reply.id]) {
        requestReplyComposerFocus(reply.id);
        window.setTimeout(() => {
          const inputNode = inlineReplyFormRef.current?.querySelector<HTMLElement>(
            POST_REPLY_COMPOSER_INPUT_SELECTOR,
          );
          inputNode?.focus({ preventScroll: true });
        }, 0);
        return;
      }

      if (!requestCloseDesktopReplyTarget()) return;

      requestReplyComposerFocus(reply.id);
      inlineReplyHasDraftRef.current = false;
      setDesktopReplyTargets({ [reply.id]: target });
    },
    [
      conversion,
      desktopReplyTargets,
      focusComposerTextarea,
      isMobile,
      postId,
      requestReplyComposerFocus,
      requestCloseDesktopReplyTarget,
    ],
  );

  const submitReply = async (
    values: ReplyComposerForm,
    parentReplyId?: string | null,
    mediaFile?: File | null,
    videoUploadOperation?: CommunityVideoUploadOperation,
  ) => {
    if (!post) return;
    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_comentar", {
        intent: {
          payload: {
            postId: post.id,
            replyId: parentReplyId ?? null,
          },
          type: parentReplyId ? "reply_comment" : "comment_post",
        },
      });
      return;
    }

    const createdReply = await submitReplyWithOptionalMedia({
      beforeUpload: () => createReplyMutation.prepare(post.id),
      createReply: createReplyMutation.mutateAsync,
      mediaFile,
      parentReplyId,
      postId: post.id,
      setReplyError,
      uploadReplyMedia: uploadReplyMediaMutation.mutateAsync,
      values,
      videoUploadOperation,
    });
    resetReplyFocusHighlight();
    setActiveFocusReplyId(createdReply.id);
    setFocusLookupReplyId(createdReply.id);

    if (parentReplyId) {
      closeDesktopReplyTarget();
      setMobileReplyTarget((currentTarget) =>
        currentTarget?.id === parentReplyId ? null : currentTarget,
      );
    } else {
      setMobileReplyTarget(null);
    }
  };

  useEffect(() => {
    if (isMobile || Object.keys(desktopReplyTargets).length === 0) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (inlineReplyFormRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('[data-reply-open-trigger="true"]')) {
        return;
      }

      requestCloseDesktopReplyTarget();
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [desktopReplyTargets, isMobile, requestCloseDesktopReplyTarget]);

  const handleTogglePostSave = () => {
    if (!post) return;

    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_salvar", {
        intent: {
          payload: {
            postId: post.id,
          },
          type: "save_post",
        },
      });
      return;
    }

    const confirm = prepareDistributionVideoAction(post.distribution_exposure_id, "save");
    saveMutation.mutate(post.saved, {
      onSuccess: (data) => {
        void confirm(data.saved === true);
      },
    });
  };

  const handleVotePost = (value: 1 | -1) => {
    if (!post) return;

    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_voto", {
        intent: {
          payload: {
            postId: post.id,
            value,
          },
          type: "vote_post",
        },
      });
      return;
    }

    const confirm = prepareDistributionVideoAction(post.distribution_exposure_id, "useful");
    voteMutation.mutate(
      { value },
      {
        onSuccess: (data) => {
          void confirm(data.value === 1);
        },
      },
    );
  };

  const handleVoteReply = (replyId: string, value: 1 | -1, exposureId?: string) => {
    if (!post) return;

    if (!conversion.isAuthenticated) {
      conversion.requestConversion("trigger_voto", {
        intent: {
          payload: {
            postId: post.id,
            replyId,
            value,
          },
          type: "vote_reply",
        },
      });
      return;
    }

    const confirm = prepareDistributionVideoAction(exposureId, "useful");
    voteMutation.mutate(
      { replyId, value },
      {
        onSuccess: (data) => {
          void confirm(data.value === 1);
        },
      },
    );
  };

  useEffect(() => {
    if (!conversion.isAuthenticated || !post) return;

    const intent = conversion.consumePendingIntent((candidate) => {
      if (String(candidate.payload?.postId ?? "") !== post.id) return false;
      if (candidate.type === "comment_post") return true;
      if (candidate.type === "save_post" && !post.saved) return true;
      if (candidate.type !== "reply_comment") return false;

      const replyId = String(candidate.payload?.replyId ?? "");

      return Boolean(replyId && findReplyInTree(replies, replyId));
    });

    if (!intent) return;

    if (intent.type === "comment_post") {
      window.setTimeout(focusMainComposer, 0);
      return;
    }

    if (intent.type === "save_post") {
      saveMutation.mutate(post.saved);
      return;
    }

    if (intent.type === "reply_comment") {
      const replyId = String(intent.payload?.replyId ?? "");
      const reply = findReplyInTree(replies, replyId);

      if (reply) {
        window.setTimeout(() => handleReplyTarget(reply), 0);
      }
    }
  }, [conversion, focusMainComposer, handleReplyTarget, post, replies, saveMutation]);

  return {
    orderToken,
    activeFocusReplyId,
    activeMobileReplyTarget,
    closeDesktopReplyTarget,
    composerRef,
    createReplyMutation,
    currentUserId,
    deleteReplyError,
    deleteReplyMutation,
    focusMainComposer,
    handleReplyTarget,
    handleTogglePostSave,
    handleVotePost,
    handleVoteReply,
    hasDesktopReplyTargets,
    hasMoreReplies,
    inlineReplyFormRef,
    isInitialRepliesLoading,
    isRepliesFetching,
    highestLoadedReplyPage,
    isLoadingMoreReplies,
    isMobile,
    loadMoreRepliesRef,
    mediaPermission,
    post,
    postError,
    postQuery,
    replies,
    repliesError,
    replyError,
    reportError,
    reportMutation,
    reportReplyMutation,
    reportTarget,
    requestNextRepliesPage,
    retryReplies: () => {
      if (!orderReady) {
        void discussionOrder.refetch();
        return;
      }
      for (const query of replyPageQueries) void query.refetch();
    },
    router,
    saveMutation,
    setInlineReplyDraftState,
    setMobileReplyTarget,
    setReportError,
    setReportTarget,
    setReplyError,
    shareFeedback,
    sharePost,
    shareReply,
    submitReply,
    uploadReplyMediaMutation,
    visibleInlineReplyTargets,
    voteMutation,
  };
};
